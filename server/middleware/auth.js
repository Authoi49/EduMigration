const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { getDb, queryOne } = require('../db');

function loadJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  const secretPath = path.join(__dirname, '..', '..', 'data', '.jwt-secret');
  const dir = path.dirname(secretPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = loadJwtSecret();
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role || 'student',
      tv: Number(user.token_version ?? 1)
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    institution: user.institution || '',
    role: user.role || 'student',
    is_active: user.is_active === undefined ? true : Boolean(user.is_active),
    must_change_password: Boolean(user.must_change_password),
    target_country: user.target_country || '',
    target_degree: user.target_degree || '',
    target_band: user.target_band || '7.0',
    created_at: user.created_at
  };
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

async function resolveUser(token) {
  if (!token) return null;
  const payload = jwt.verify(token, JWT_SECRET);
  const db = await getDb();
  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [payload.sub]);
  if (!user) return null;
  if (user.is_active !== undefined && Number(user.is_active) === 0) return null;
  const currentTv = Number(user.token_version ?? 1);
  const tokenTv = Number(payload.tv ?? 1);
  if (tokenTv !== currentTv) return null;
  return user;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        error: 'Login required. Please sign in or create an account to continue.',
        code: 'AUTH_REQUIRED'
      });
    }
    const user = await resolveUser(token);
    if (!user) {
      return res.status(401).json({
        error: 'Your session expired or account was not found. Please log in again.',
        code: 'INVALID_TOKEN'
      });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      error: 'Invalid or expired session token. Please log in again.',
      code: 'INVALID_TOKEN'
    });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const user = await resolveUser(token);
      if (user) req.user = user;
    }
  } catch (_err) {
    // Ignore invalid optional token and proceed as guest
  }
  next();
}

async function requireAdmin(req, res, next) {
  await requireAuth(req, res, async () => {
    try {
      // Re-check admin role and active status freshly from the database on every admin request
      const db = await getDb();
      const freshUser = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]);
      const isAllowed =
        freshUser &&
        Number(freshUser.is_active ?? 1) === 1 &&
        (freshUser.role === 'admin' || freshUser.role === 'owner');
      if (!isAllowed) {
        return res.status(403).json({
          error: 'Admin access required.',
          code: 'ADMIN_REQUIRED'
        });
      }
      req.user = freshUser;
      next();
    } catch (err) {
      console.error('Admin auth check error:', err);
      return res.status(500).json({ error: 'Unable to verify admin permissions.' });
    }
  });
}

async function requireOwner(req, res, next) {
  await requireAuth(req, res, async () => {
    try {
      const db = await getDb();
      const freshUser = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user.id]);
      const isOwner =
        freshUser &&
        Number(freshUser.is_active ?? 1) === 1 &&
        freshUser.role === 'owner';
      if (!isOwner) {
        return res.status(403).json({
          error: 'Owner access required.',
          code: 'OWNER_REQUIRED'
        });
      }
      req.user = freshUser;
      next();
    } catch (err) {
      console.error('Owner auth check error:', err);
      return res.status(500).json({ error: 'Unable to verify owner permissions.' });
    }
  });
}

module.exports = {
  signToken,
  sanitizeUser,
  requireAuth,
  optionalAuth,
  requireAdmin,
  requireOwner
};
