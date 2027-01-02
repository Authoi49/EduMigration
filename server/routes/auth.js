const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb, nowUtcString, queryOne, run } = require('../db');
const { signToken, sanitizeUser, requireAuth } = require('../middleware/auth');

const router = express.Router();

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function makeResetRef() {
  return 'RST-' + Math.floor(100000 + Math.random() * 900000);
}

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const institution = String(req.body.institution || '').trim();
    const password = String(req.body.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!phone || phone.length < 7) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const db = await getDb();
    const existing = await queryOne(db, 'SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please switch to Login.',
        code: 'EMAIL_EXISTS'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await run(
      db,
      `INSERT INTO users (name, email, phone, institution, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'student')`,
      [name, email, phone, institution, passwordHash]
    );

    const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [result.lastInsertRowid]);
    const token = signToken(user);

    return res.status(201).json({
      message: 'Account created successfully! Welcome to EduMigration.',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter both your email address and password.' });
    }

    const db = await getDb();
    const user = await queryOne(db, 'SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password. Try again or use Forgot Password below.',
        code: 'INVALID_CREDENTIALS'
      });
    }
    if (user.is_active !== undefined && Number(user.is_active) === 0) {
      return res.status(403).json({
        error: 'This account has been disabled.',
        code: 'ACCOUNT_DISABLED'
      });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({
        error: 'Invalid email or password. Try again or use Forgot Password below.',
        code: 'INVALID_CREDENTIALS'
      });
    }

    const token = signToken(user);
    return res.json({
      message: 'Login successful!',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to log in right now. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const name = String(req.body.name ?? req.user.name).trim();
    const phone = String(req.body.phone ?? req.user.phone).trim();
    const institution = String(req.body.institution ?? req.user.institution ?? '').trim();
    const target_country = String(req.body.target_country ?? req.user.target_country ?? '').trim();
    const target_degree = String(req.body.target_degree ?? req.user.target_degree ?? '').trim();
    const target_band = String(req.body.target_band ?? req.user.target_band ?? '7.0').trim();

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (!phone || phone.length < 7) {
      return res.status(400).json({ error: 'Please provide a valid phone number.' });
    }

    const db = await getDb();
    await run(
      db,
      `UPDATE users
       SET name = ?, phone = ?, institution = ?, target_country = ?, target_degree = ?, target_band = ?, updated_at = ?
       WHERE id = ?`,
      [name, phone, institution, target_country, target_degree, target_band, nowUtcString(), req.user.id]
    );

    const updated = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]);
    return res.json({
      message: 'Profile updated successfully.',
      user: sanitizeUser(updated)
    });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const db = await getDb();
    const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    if (user.password_hash) {
      const valid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await run(
      db,
      `UPDATE users SET password_hash = ?, must_change_password = 0, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?`,
      [newHash, nowUtcString(), user.id]
    );

    const updated = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [user.id]);
    const token = signToken(updated);
    return res.json({
      message: 'Password updated successfully.',
      token,
      user: sanitizeUser(updated)
    });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Unable to update password.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const note = String(req.body.note || '').trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter the email address linked to your account.' });
    }

    const db = await getDb();
    const refCode = makeResetRef();
    await run(
      db,
      `INSERT INTO password_resets (ref_code, email, phone, note, status) VALUES (?, ?, ?, ?, 'pending')`,
      [refCode, email, phone, note]
    );

    const waText = encodeURIComponent(
      `Hello EduMigration Admin! Password Reset Request\nRef: ${refCode}\nEmail: ${email}${phone ? `\nPhone: ${phone}` : ''}`
    );

    return res.status(201).json({
      message: `Password reset request saved (Ref: ${refCode}). Please contact Admin on WhatsApp (+880 1755-040404) for quick verification.`,
      ref_code: refCode,
      whatsapp_url: `https://wa.me/8801755040404?text=${waText}`
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Unable to submit password reset request.' });
  }
});

module.exports = router;
