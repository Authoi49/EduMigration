import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../db/index.ts';
import { passwordResets, users } from '../db/schema.ts';
import { getUserByEmail, sanitizeUser } from '../db/users.ts';
import { firebaseConfig } from '../lib/firebase-admin.ts';
import { requireAuth, signToken, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

function isValidEmail(email: string): boolean {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function makeResetRef(): string {
  return 'RST-' + Math.floor(100000 + Math.random() * 900000);
}

// GET /api/auth/config — Public Firebase web config for Google Sign-In
router.get('/config', (_req, res: Response) => {
  res.json({ firebaseConfig });
});

// POST /api/auth/firebase — Sync authenticated Firebase user into PostgreSQL
router.post('/firebase', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({
    message: 'Signed in with Google successfully!',
    user: sanitizeUser(req.user),
  });
});

function getDbErrorMessage(err: unknown, fallback: string): string {
  const root = err as { code?: string; cause?: { code?: string } } | null;
  const code = root?.cause?.code || root?.code || '';
  if (code === '42P01') {
    return 'Database tables are not initialized yet. Run the schema migration and seed script.';
  }
  if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'ETIMEDOUT' || code === 'ECONNRESET') {
    return 'Cannot connect to PostgreSQL database. Check DATABASE_URL or SQL_* environment variables.';
  }
  if (code === '28P01') {
    return 'Database authentication failed. Check database credentials.';
  }
  return fallback;
}

// POST /api/auth/signup
router.post('/signup', async (req, res: Response) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const institution = String(req.body?.institution || '').trim();
    const password = String(req.body?.password || '');

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!phone || phone.length < 7) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists. Please switch to Login.',
        code: 'EMAIL_EXISTS',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const uid = `local:${crypto.randomUUID()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        name,
        email,
        phone,
        institution,
        passwordHash,
        role: 'student',
      })
      .returning();

    const token = signToken(created);
    res.status(201).json({
      message: 'Account created successfully! Welcome to EduMigration.',
      token,
      user: sanitizeUser(created),
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({
      error: getDbErrorMessage(err, 'Unable to create account right now. Please try again.'),
    });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res: Response) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please enter both your email address and password.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({
        error: 'Invalid email or password. Try again, sign in with Google, or use Forgot Password.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({
        error: 'Invalid email or password. Try again or use Forgot Password below.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    const token = signToken(user);
    res.json({
      message: 'Login successful!',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({
      error: getDbErrorMessage(err, 'Unable to log in right now. Please try again.'),
    });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: sanitizeUser(req.user) });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const current = req.user!;
    const name = String(req.body?.name ?? current.name).trim();
    const phone = String(req.body?.phone ?? current.phone).trim();
    const institution = String(req.body?.institution ?? current.institution ?? '').trim();
    const targetCountry = String(req.body?.target_country ?? current.targetCountry ?? '').trim();
    const targetDegree = String(req.body?.target_degree ?? current.targetDegree ?? '').trim();
    const targetBand = String(req.body?.target_band ?? current.targetBand ?? '7.0').trim();

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!phone || phone.length < 7) {
      res.status(400).json({ error: 'Please provide a valid phone number.' });
      return;
    }

    const [updated] = await db
      .update(users)
      .set({
        name,
        phone,
        institution,
        targetCountry,
        targetDegree,
        targetBand,
        updatedAt: new Date(),
      })
      .where(eq(users.id, current.id))
      .returning();

    res.json({
      message: 'Profile updated successfully.',
      user: sanitizeUser(updated),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res: Response) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const note = String(req.body?.note || '').trim();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter the email address linked to your account.' });
      return;
    }

    const refCode = makeResetRef();
    await db.insert(passwordResets).values({
      refCode,
      email,
      phone,
      note,
      status: 'pending',
    });

    const waText = encodeURIComponent(
      `Hello EduMigration Admin! Password Reset Request\nRef: ${refCode}\nEmail: ${email}${phone ? `\nPhone: ${phone}` : ''}`
    );

    res.status(201).json({
      message: `Password reset request saved (Ref: ${refCode}). Please contact Admin on WhatsApp (+880 1755-040404) for quick verification.`,
      ref_code: refCode,
      whatsapp_url: `https://wa.me/8801755040404?text=${waText}`,
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to submit password reset request.' });
  }
});

export default router;
