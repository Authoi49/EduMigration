const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb, nowUtcString, queryAll, queryOne, run, withTransaction } = require('../db');
const { requireAdmin, sanitizeUser, signToken } = require('../middleware/auth');

const router = express.Router();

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
    if (!user || !user.password_hash || user.role !== 'admin') {
      recordFailedAttempt(rlKey);
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      recordFailedAttempt(rlKey);
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    clearAttempts(rlKey);
    const token = signToken(user);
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

      await run(
        txDb,
        'UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?',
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

module.exports = router;
