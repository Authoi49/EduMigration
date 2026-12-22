import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getUserById, sanitizeUser, upsertFirebaseUser, type UserRow } from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: UserRow;
  authProvider?: 'firebase' | 'jwt';
}

const JWT_SECRET =
  process.env['JWT_SECRET'] && process.env['JWT_SECRET'].trim().length >= 16
    ? process.env['JWT_SECRET'].trim()
    : crypto.randomBytes(48).toString('hex');

const JWT_EXPIRES_IN = process.env['JWT_EXPIRES_IN'] || '7d';

export function signToken(user: UserRow): string {
  return jwt.sign(
    { sub: user.id, uid: user.uid, email: user.email, role: user.role || 'student' },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export { sanitizeUser };

function extractToken(req: Request): string | null {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    return token || null;
  }
  return null;
}

async function resolveUserFromToken(
  token: string
): Promise<{ user: UserRow; provider: 'firebase' | 'jwt' } | null> {
  // 1. Cryptographically verify Firebase ID token first (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded && decoded.uid && decoded.email) {
      const user = await upsertFirebaseUser({
        uid: decoded.uid,
        email: decoded.email,
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
      });
      return { user, provider: 'firebase' };
    }
  } catch (_firebaseErr) {
    // Not a Firebase ID token; fall back to local JWT verification
  }

  // 2. Verify app-issued JWT for email/password accounts
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: number | string };
    const userId = Number(payload?.sub);
    if (!Number.isInteger(userId) || userId <= 0) return null;
    const user = await getUserById(userId);
    if (!user) return null;
    return { user, provider: 'jwt' };
  } catch (_jwtErr) {
    return null;
  }
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({
        error: 'Login required. Please sign in or create an account to continue.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }

    const resolved = await resolveUserFromToken(token);
    if (!resolved) {
      res.status(401).json({
        error: 'Invalid or expired session token. Please log in again.',
        code: 'INVALID_TOKEN',
      });
      return;
    }

    req.user = resolved.user;
    req.authProvider = resolved.provider;
    next();
  } catch (err) {
    console.error('Authentication middleware error:', err);
    res.status(401).json({
      error: 'Invalid or expired session token. Please log in again.',
      code: 'INVALID_TOKEN',
    });
  }
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (token) {
      const resolved = await resolveUserFromToken(token);
      if (resolved) {
        req.user = resolved.user;
        req.authProvider = resolved.provider;
      }
    }
  } catch (_err) {
    // Proceed as guest
  }
  next();
}
