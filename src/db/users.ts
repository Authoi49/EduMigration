import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export type UserRow = typeof users.$inferSelect;

export interface SafeUser {
  id: number;
  uid: string;
  name: string;
  email: string;
  phone: string;
  institution: string;
  role: string;
  target_country: string;
  target_degree: string;
  target_band: string;
  created_at: string;
}

export function sanitizeUser(user: UserRow | null | undefined): SafeUser | null {
  if (!user) return null;
  return {
    id: user.id,
    uid: user.uid,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    institution: user.institution || '',
    role: user.role || 'student',
    target_country: user.targetCountry || '',
    target_degree: user.targetDegree || '',
    target_band: user.targetBand || '7.0',
    created_at: user.createdAt instanceof Date ? user.createdAt.toISOString() : String(user.createdAt || ''),
  };
}

export async function getUserById(id: number): Promise<UserRow | null> {
  try {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Database query failed (getUserById):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  try {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Database query failed (getUserByEmail):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertFirebaseUser(params: {
  uid: string;
  email: string;
  name?: string;
}): Promise<UserRow> {
  const email = params.email.trim().toLowerCase();
  const displayName = (params.name || email.split('@')[0] || 'Student').trim();

  try {
    // Link existing email/password account if same email signs in via Google
    const existingByEmail = await getUserByEmail(email);
    if (existingByEmail && existingByEmail.uid !== params.uid) {
      const [updated] = await db
        .update(users)
        .set({
          uid: params.uid,
          name: existingByEmail.name || displayName,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      return updated;
    }

    const [row] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email,
        name: displayName,
        role: 'student',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
