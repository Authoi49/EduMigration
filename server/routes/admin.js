const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb, nowUtcString, queryAll, queryOne, run, withTransaction } = require('../db');
const { requireAdmin, requireOwner, sanitizeUser, signToken } = require('../middleware/auth');
const { deleteUploadedFile, processAndSaveImage, uploadMiddleware } = require('../lib/uploads');
const { getSiteSettings, saveSiteSettings } = require('../lib/settings');
const { clearPublicCache } = require('../lib/publicCache');
const adminContentRoutes = require('./adminContent');

const router = express.Router();

async function writeActivityLog(actor, action, target = '', details = '') {
  try {
    if (!actor || !actor.email) return;
    const db = await getDb();
    await run(
      db,
      `INSERT INTO admin_activity_logs (actor_id, actor_email, actor_role, action, target, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [actor.id || null, actor.email, actor.role || 'admin', action, String(target || ''), String(details || '')]
    );
  } catch (_e) {
    // Non-fatal logging error
  }
}

// Clear public content cache and log admin mutations automatically
router.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.path !== '/login') {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        clearPublicCache();
        if (req.user && !req.skipAutoAudit) {
          writeActivityLog(req.user, `${req.method} ${req.path}`, req.params?.id || '', '');
        }
      }
    });
  }
  next();
});

// In-memory rate limiter for admin login (5 attempts per 15 minutes per IP+email)
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const loginAttempts = new Map();

function getRateLimitKey(req, email) {
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
  return `${ip}:${email || 'unknown'}`;
}

function checkRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(key) {
  loginAttempts.delete(key);
}

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  const bytes = crypto.randomBytes(12);
  let out = '';
  for (let i = 0; i < 12; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

// POST /api/admin/login (rate-limited)
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const rlKey = getRateLimitKey(req, email);

    const rl = checkRateLimit(rlKey);
    if (!rl.allowed) {
      res.set('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({
        error: `Too many login attempts. Please wait ${Math.ceil(rl.retryAfterSec / 60)} minute(s) and try again.`,
        code: 'RATE_LIMITED'
      });
    }

    if (!email || !password) {
      recordFailedAttempt(rlKey);
      return res.status(400).json({ error: 'Please enter both email and password.' });
    }

    const db = await getDb();
    const user = await queryOne(db, 'SELECT * FROM users WHERE email = ?', [email]);
    const isAdminRole = user && (user.role === 'admin' || user.role === 'owner');
    if (!user || !user.password_hash || !isAdminRole) {
      recordFailedAttempt(rlKey);
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }
    if (user.is_active !== undefined && Number(user.is_active) === 0) {
      return res.status(403).json({ error: 'This admin account is disabled. Contact an Owner.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      recordFailedAttempt(rlKey);
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    clearAttempts(rlKey);
    const token = signToken(user);
    await writeActivityLog(user, 'LOGIN', user.email, 'Admin panel login');
    return res.json({
      message: 'Admin login successful.',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('Admin login error:', err);
    return res.status(500).json({ error: 'Unable to log in right now.' });
  }
});

// GET /api/admin/me
router.get('/me', requireAdmin, async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

// POST /api/admin/change-password — Every admin can change their own password; invalidates old sessions
router.post('/change-password', requireAdmin, async (req, res) => {
  try {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    const db = await getDb();
    const fresh = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, fresh.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await run(
      db,
      `UPDATE users SET password_hash = ?, must_change_password = 0, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?`,
      [newHash, nowUtcString(), fresh.id]
    );
    const updated = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [fresh.id]);
    req.skipAutoAudit = true;
    await writeActivityLog(updated, 'CHANGE_OWN_PASSWORD', updated.email, 'Changed own password');

    return res.json({
      message: 'Password updated! Other active sessions have been logged out.',
      token: signToken(updated),
      user: sanitizeUser(updated)
    });
  } catch (err) {
    console.error('Admin change password error:', err);
    return res.status(500).json({ error: 'Unable to update password.' });
  }
});

// GET /api/admin/overview
router.get('/overview', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const [studentsRow, enrollRow, mockRow, pendingApptRow, pendingResetRow] = await Promise.all([
      queryOne(db, `SELECT COUNT(*) AS cnt FROM users WHERE role = 'student'`),
      queryOne(db, `SELECT COUNT(*) AS cnt FROM enrollments`),
      queryOne(db, `SELECT COUNT(*) AS cnt FROM mock_test_attempts`),
      queryOne(db, `SELECT COUNT(*) AS cnt FROM appointments WHERE status = 'pending'`),
      queryOne(db, `SELECT COUNT(*) AS cnt FROM password_resets WHERE status = 'pending'`),
    ]);

    return res.json({
      stats: {
        students: Number(studentsRow?.cnt || 0),
        enrollments: Number(enrollRow?.cnt || 0),
        mock_attempts: Number(mockRow?.cnt || 0),
        pending_appointments: Number(pendingApptRow?.cnt || 0),
        pending_resets: Number(pendingResetRow?.cnt || 0),
      }
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    return res.status(500).json({ error: 'Unable to load overview.' });
  }
});

// GET /api/admin/students — list of students with their enrollments
router.get('/students', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const students = await queryAll(
      db,
      `SELECT id, name, email, phone, institution, role, must_change_password, target_country, target_degree, target_band, created_at
       FROM users
       WHERE role = 'student'
       ORDER BY id DESC`
    );

    const enrollments = await queryAll(
      db,
      `SELECT e.user_id, e.status, e.enrolled_at, c.slug AS course_slug, c.title AS course_title
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       ORDER BY e.id DESC`
    );

    const enrollMap = new Map();
    for (const e of enrollments) {
      if (!enrollMap.has(e.user_id)) enrollMap.set(e.user_id, []);
      enrollMap.get(e.user_id).push({
        course_slug: e.course_slug,
        course_title: e.course_title,
        status: e.status,
        enrolled_at: e.enrolled_at,
      });
    }

    return res.json({
      students: students.map((s) => ({
        ...s,
        must_change_password: Boolean(s.must_change_password),
        enrollments: enrollMap.get(s.id) || [],
      }))
    });
  } catch (err) {
    console.error('Admin students error:', err);
    return res.status(500).json({ error: 'Unable to load students.' });
  }
});

// GET /api/admin/appointments
router.get('/appointments', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const appointments = await queryAll(
      db,
      `SELECT id, ref_code, user_id, name, phone, preferred_uni, course_or_service, preferred_time, status, created_at
       FROM appointments
       ORDER BY id DESC`
    );
    return res.json({ appointments });
  } catch (err) {
    console.error('Admin appointments error:', err);
    return res.status(500).json({ error: 'Unable to load appointments.' });
  }
});

// PATCH /api/admin/appointments/:id
router.patch('/appointments/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '').trim().toLowerCase();
    const allowed = ['pending', 'confirmed', 'completed', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid appointment status.' });
    }

    const db = await getDb();
    const existing = await queryOne(db, 'SELECT id FROM appointments WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    await run(db, 'UPDATE appointments SET status = ? WHERE id = ?', [status, id]);
    const updated = await queryOne(db, 'SELECT * FROM appointments WHERE id = ?', [id]);
    return res.json({ message: 'Appointment updated.', appointment: updated });
  } catch (err) {
    console.error('Admin update appointment error:', err);
    return res.status(500).json({ error: 'Unable to update appointment.' });
  }
});

// GET /api/admin/password-resets
router.get('/password-resets', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const resets = await queryAll(
      db,
      `SELECT r.id, r.ref_code, r.email, r.phone, r.note, r.status, r.created_at,
              u.id AS user_id, u.name AS user_name
       FROM password_resets r
       LEFT JOIN users u ON u.email = r.email
       ORDER BY r.id DESC`
    );
    return res.json({ resets });
  } catch (err) {
    console.error('Admin password resets error:', err);
    return res.status(500).json({ error: 'Unable to load password reset requests.' });
  }
});

// POST /api/admin/password-resets/:id/resolve — generates a one-time temporary password & forces change at next login
router.post('/password-resets/:id/resolve', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const tempPassword = generateTempPassword();
    const tempHash = await bcrypt.hash(tempPassword, 10);

    const result = await withTransaction(async (txDb) => {
      const resetRow = await queryOne(txDb, 'SELECT * FROM password_resets WHERE id = ?', [id]);
      if (!resetRow) return { error: 'Password reset request not found.', status: 404 };

      const user = await queryOne(txDb, 'SELECT id, email, role FROM users WHERE email = ?', [resetRow.email]);
      if (!user) {
        return { error: `No registered account found for ${resetRow.email}.`, status: 404 };
      }
      if (user.role === 'owner' || user.role === 'admin') {
        return {
          error: 'Admin and Owner accounts cannot be reset from the student password reset queue.',
          status: 403
        };
      }

      await run(
        txDb,
        'UPDATE users SET password_hash = ?, must_change_password = 1, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?',
        [tempHash, nowUtcString(), user.id],
        false
      );
      await run(
        txDb,
        "UPDATE password_resets SET status = 'resolved' WHERE id = ?",
        [id],
        false
      );

      return { resetRow, user };
    });

    if (result.error) {
      return res.status(result.status || 400).json({ error: result.error });
    }

    return res.json({
      message: 'Temporary password generated. Copy it now — it will not be shown again.',
      ref_code: result.resetRow.ref_code,
      email: result.user.email,
      temporary_password: tempPassword
    });
  } catch (err) {
    console.error('Resolve password reset error:', err);
    return res.status(500).json({ error: 'Unable to resolve password reset request.' });
  }
});

// POST /api/admin/password-resets/:id/dismiss
router.post('/password-resets/:id/dismiss', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const resetRow = await queryOne(db, 'SELECT id FROM password_resets WHERE id = ?', [id]);
    if (!resetRow) {
      return res.status(404).json({ error: 'Password reset request not found.' });
    }
    await run(db, "UPDATE password_resets SET status = 'dismissed' WHERE id = ?", [id]);
    return res.json({ message: 'Password reset request dismissed.' });
  } catch (err) {
    console.error('Dismiss password reset error:', err);
    return res.status(500).json({ error: 'Unable to dismiss password reset request.' });
  }
});

// ===========================================================================
// PHASE 2: IMAGE UPLOAD, LOGO & BANNERS
// ===========================================================================

function handleMulterUpload(req, res, next) {
  uploadMiddleware.single('file')(req, res, (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE'
        ? 'Image file is too large (maximum 5 MB allowed).'
        : err.message || 'File upload failed.';
      return res.status(400).json({ error: msg });
    }
    next();
  });
}

// POST /api/admin/upload?slot=banner|logo|story|mentor|university|course|review
router.post('/upload', requireAdmin, handleMulterUpload, async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'Please select a JPG, PNG, or WebP image file.' });
    }
    const slot = String(req.query.slot || req.body?.slot || 'banner').trim().toLowerCase();
    const saved = await processAndSaveImage(req.file.buffer, slot);
    return res.status(201).json({
      message: 'Image uploaded and optimized successfully.',
      ...saved
    });
  } catch (err) {
    console.error('Admin image upload error:', err);
    return res.status(err.status || 500).json({ error: err.message || 'Unable to process uploaded image.' });
  }
});

// GET /api/admin/media
router.get('/media', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const items = await queryAll(
      db,
      'SELECT * FROM site_media ORDER BY slot ASC, sort_order ASC, id ASC'
    );
    return res.json({
      items: items.map((m) => ({ ...m, is_visible: Boolean(m.is_visible) }))
    });
  } catch (err) {
    console.error('Admin media list error:', err);
    return res.status(500).json({ error: 'Unable to load media items.' });
  }
});

// POST /api/admin/media
router.post('/media', requireAdmin, async (req, res) => {
  try {
    const slot = req.body.slot === 'logo' ? 'logo' : 'banner';
    const title = String(req.body.title || '').trim();
    const titleBn = String(req.body.title_bn || '').trim();
    const subtitle = String(req.body.subtitle || '').trim();
    const subtitleBn = String(req.body.subtitle_bn || '').trim();
    const imageUrl = String(req.body.image_url || '').trim();
    const linkUrl = String(req.body.link_url || '').trim();
    const isVisible = req.body.is_visible === false || req.body.is_visible === 0 ? 0 : 1;

    if (!imageUrl) {
      return res.status(400).json({ error: 'Please upload an image first.' });
    }

    const db = await getDb();
    if (slot === 'logo') {
      const existingLogos = await queryAll(db, "SELECT id, image_url FROM site_media WHERE slot = 'logo'");
      for (const old of existingLogos) {
        if (old.image_url && old.image_url !== imageUrl) {
          deleteUploadedFile(old.image_url);
        }
        await run(db, 'DELETE FROM site_media WHERE id = ?', [old.id]);
      }
    }

    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS max_ord FROM site_media WHERE slot = ?', [slot]);
    const sortOrder = Number(maxRow?.max_ord || 0) + 1;

    const ins = await run(
      db,
      `INSERT INTO site_media (slot, title, title_bn, subtitle, subtitle_bn, image_url, link_url, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [slot, title, titleBn, subtitle, subtitleBn, imageUrl, linkUrl, sortOrder, isVisible]
    );
    const saved = await queryOne(db, 'SELECT * FROM site_media WHERE id = ?', [ins.lastInsertRowid]);
    return res.status(201).json({
      message: slot === 'logo' ? 'Logo saved.' : 'Banner added.',
      item: { ...saved, is_visible: Boolean(saved.is_visible) }
    });
  } catch (err) {
    console.error('Admin media create error:', err);
    return res.status(500).json({ error: 'Unable to save media item.' });
  }
});

// PATCH /api/admin/media/reorder
router.patch('/media/reorder', requireAdmin, async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    await withTransaction(async (txDb) => {
      for (let i = 0; i < ids.length; i++) {
        await run(txDb, 'UPDATE site_media SET sort_order = ? WHERE id = ?', [i + 1, ids[i]], false);
      }
    });
    return res.json({ message: 'Order updated.' });
  } catch (err) {
    console.error('Admin media reorder error:', err);
    return res.status(500).json({ error: 'Unable to reorder media.' });
  }
});

// PUT /api/admin/media/:id
router.put('/media/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const existing = await queryOne(db, 'SELECT * FROM site_media WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Media item not found.' });

    const title = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
    const titleBn = req.body.title_bn !== undefined ? String(req.body.title_bn).trim() : existing.title_bn;
    const subtitle = req.body.subtitle !== undefined ? String(req.body.subtitle).trim() : existing.subtitle;
    const subtitleBn = req.body.subtitle_bn !== undefined ? String(req.body.subtitle_bn).trim() : existing.subtitle_bn;
    const imageUrl = req.body.image_url !== undefined ? String(req.body.image_url).trim() : existing.image_url;
    const linkUrl = req.body.link_url !== undefined ? String(req.body.link_url).trim() : existing.link_url;
    const isVisible = req.body.is_visible !== undefined
      ? (req.body.is_visible ? 1 : 0)
      : existing.is_visible;

    if (imageUrl !== existing.image_url) {
      deleteUploadedFile(existing.image_url);
    }

    await run(
      db,
      `UPDATE site_media
       SET title = ?, title_bn = ?, subtitle = ?, subtitle_bn = ?, image_url = ?, link_url = ?, is_visible = ?
       WHERE id = ?`,
      [title, titleBn, subtitle, subtitleBn, imageUrl, linkUrl, isVisible, id]
    );
    const updated = await queryOne(db, 'SELECT * FROM site_media WHERE id = ?', [id]);
    return res.json({
      message: 'Media updated.',
      item: { ...updated, is_visible: Boolean(updated.is_visible) }
    });
  } catch (err) {
    console.error('Admin media update error:', err);
    return res.status(500).json({ error: 'Unable to update media item.' });
  }
});

// DELETE /api/admin/media/:id
router.delete('/media/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const existing = await queryOne(db, 'SELECT * FROM site_media WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Media item not found.' });

    await run(db, 'DELETE FROM site_media WHERE id = ?', [id]);
    deleteUploadedFile(existing.image_url);
    return res.json({ message: 'Media item deleted.' });
  } catch (err) {
    console.error('Admin media delete error:', err);
    return res.status(500).json({ error: 'Unable to delete media item.' });
  }
});

// ===========================================================================
// PHASE 3: SITE TEXT, STATS, 3 STEPS, CONTACT & SOCIAL LINKS
// ===========================================================================

// GET /api/admin/settings
router.get('/settings', requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    const settings = await getSiteSettings(db);
    return res.json({ settings });
  } catch (err) {
    console.error('Admin get settings error:', err);
    return res.status(500).json({ error: 'Unable to load site settings.' });
  }
});

// PUT /api/admin/settings
router.put('/settings', requireAdmin, async (req, res) => {
  try {
    const updates = req.body && typeof req.body === 'object' ? req.body : {};
    await saveSiteSettings(updates);
    const db = await getDb();
    const settings = await getSiteSettings(db);
    return res.json({ message: 'Site settings saved.', settings });
  } catch (err) {
    console.error('Admin save settings error:', err);
    return res.status(500).json({ error: 'Unable to save site settings.' });
  }
});

// ===========================================================================
// OWNER-ONLY: ADMIN ACCOUNT MANAGEMENT & ACTIVITY LOG
// ===========================================================================
async function countActiveOwners(db) {
  const row = await queryOne(
    db,
    "SELECT COUNT(*) AS cnt FROM users WHERE role = 'owner' AND COALESCE(is_active, 1) = 1"
  );
  return Number(row?.cnt || 0);
}

router.get('/admins', requireOwner, async (_req, res) => {
  try {
    const db = await getDb();
    const admins = await queryAll(
      db,
      `SELECT id, name, email, role, is_active, must_change_password, created_at, updated_at
       FROM users WHERE role IN ('owner', 'admin') ORDER BY id ASC`
    );
    return res.json({
      admins: admins.map((a) => ({
        ...a,
        is_active: a.is_active === undefined ? true : Boolean(a.is_active),
        must_change_password: Boolean(a.must_change_password)
      }))
    });
  } catch (err) {
    console.error('List admins error:', err);
    return res.status(500).json({ error: 'Unable to load admin accounts.' });
  }
});

router.post('/admins', requireOwner, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = req.body.role === 'owner' ? 'owner' : 'admin';

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const db = await getDb();
    const existing = await queryOne(db, 'SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const tempPassword = generateTempPassword();
    const tempHash = await bcrypt.hash(tempPassword, 10);
    const ins = await run(
      db,
      `INSERT INTO users (name, email, phone, institution, password_hash, role, is_active, token_version, must_change_password)
       VALUES (?, ?, '', '', ?, ?, 1, 1, 1)`,
      [name, email, tempHash, role]
    );
    const created = await queryOne(db, 'SELECT id, name, email, role, is_active, must_change_password, created_at FROM users WHERE id = ?', [ins.lastInsertRowid]);
    req.skipAutoAudit = true;
    await writeActivityLog(req.user, 'CREATE_ADMIN', email, `Created ${role} account`);

    return res.status(201).json({
      message: 'Admin account created. Copy the temporary password now — it will not be shown again.',
      admin: { ...created, is_active: Boolean(created.is_active), must_change_password: Boolean(created.must_change_password) },
      temporary_password: tempPassword
    });
  } catch (err) {
    console.error('Create admin error:', err);
    return res.status(500).json({ error: 'Unable to create admin account.' });
  }
});

router.patch('/admins/:id', requireOwner, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a name and a valid email address.' });
    }
    const db = await getDb();
    const target = await queryOne(db, "SELECT id FROM users WHERE id = ? AND role IN ('admin', 'owner')", [id]);
    if (!target) return res.status(404).json({ error: 'Admin account not found.' });
    const clash = await queryOne(db, 'SELECT id FROM users WHERE email = ? AND id <> ?', [email, id]);
    if (clash) return res.status(409).json({ error: 'An account with this email already exists.' });
    await run(db, 'UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, id]);
    return res.json({ message: 'Account updated.' });
  } catch (err) {
    console.error('Edit admin error:', err);
    return res.status(500).json({ error: 'Unable to update account.' });
  }
});

router.post('/admins/:id/reset-password', requireOwner, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const target = await queryOne(db, "SELECT * FROM users WHERE id = ? AND role IN ('owner', 'admin')", [id]);
    if (!target) return res.status(404).json({ error: 'Admin account not found.' });

    const tempPassword = generateTempPassword();
    const tempHash = await bcrypt.hash(tempPassword, 10);
    await run(
      db,
      `UPDATE users SET password_hash = ?, must_change_password = 1, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?`,
      [tempHash, nowUtcString(), id]
    );
    req.skipAutoAudit = true;
    await writeActivityLog(req.user, 'RESET_ADMIN_PASSWORD', target.email, 'Generated temp password & logged out old sessions');

    return res.json({
      message: 'Temporary password generated and old sessions logged out.',
      email: target.email,
      temporary_password: tempPassword
    });
  } catch (err) {
    console.error('Reset admin password error:', err);
    return res.status(500).json({ error: 'Unable to reset admin password.' });
  }
});

router.patch('/admins/:id/status', requireOwner, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const nextActive = req.body.is_active ? 1 : 0;
    const db = await getDb();
    const target = await queryOne(db, "SELECT * FROM users WHERE id = ? AND role IN ('owner', 'admin')", [id]);
    if (!target) return res.status(404).json({ error: 'Admin account not found.' });

    if (nextActive === 0 && target.role === 'owner' && Number(target.is_active ?? 1) === 1) {
      const activeOwners = await countActiveOwners(db);
      if (activeOwners <= 1) {
        return res.status(400).json({ error: 'Cannot disable the last active Owner.' });
      }
    }

    await run(
      db,
      `UPDATE users SET is_active = ?, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?`,
      [nextActive, nowUtcString(), id]
    );
    req.skipAutoAudit = true;
    await writeActivityLog(req.user, nextActive ? 'ENABLE_ADMIN' : 'DISABLE_ADMIN', target.email, '');

    return res.json({
      message: nextActive ? 'Admin account enabled.' : 'Admin account disabled and logged out.',
      is_active: Boolean(nextActive)
    });
  } catch (err) {
    console.error('Update admin status error:', err);
    return res.status(500).json({ error: 'Unable to update admin status.' });
  }
});

router.patch('/admins/:id/role', requireOwner, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const nextRole = req.body.role === 'owner' ? 'owner' : 'admin';
    const db = await getDb();
    const target = await queryOne(db, "SELECT * FROM users WHERE id = ? AND role IN ('owner', 'admin')", [id]);
    if (!target) return res.status(404).json({ error: 'Admin account not found.' });

    if (target.role === 'owner' && nextRole !== 'owner' && Number(target.is_active ?? 1) === 1) {
      const activeOwners = await countActiveOwners(db);
      if (activeOwners <= 1) {
        return res.status(400).json({ error: 'Cannot demote the last active Owner.' });
      }
    }

    await run(
      db,
      `UPDATE users SET role = ?, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?`,
      [nextRole, nowUtcString(), id]
    );
    req.skipAutoAudit = true;
    await writeActivityLog(req.user, 'CHANGE_ADMIN_ROLE', target.email, `Role -> ${nextRole}`);

    return res.json({ message: `Role updated to ${nextRole}.`, role: nextRole });
  } catch (err) {
    console.error('Update admin role error:', err);
    return res.status(500).json({ error: 'Unable to update admin role.' });
  }
});

router.get('/activity-logs', requireOwner, async (_req, res) => {
  try {
    const db = await getDb();
    const logs = await queryAll(
      db,
      'SELECT id, actor_email, actor_role, action, target, details, created_at FROM admin_activity_logs ORDER BY id DESC LIMIT 200'
    );
    return res.json({ logs });
  } catch (err) {
    console.error('Activity logs error:', err);
    return res.status(500).json({ error: 'Unable to load activity logs.' });
  }
});

router.use('/', adminContentRoutes);

module.exports = router;
