import { desc, eq } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../db/index.ts';
import { appointments } from '../db/schema.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

function generateRefCode(): string {
  return 'EDU-' + Math.floor(100000 + Math.random() * 900000);
}

function serializeAppointment(row: typeof appointments.$inferSelect) {
  return {
    id: row.id,
    ref_code: row.refCode,
    user_id: row.userId,
    name: row.name,
    phone: row.phone,
    preferred_uni: row.preferredUni,
    course_or_service: row.courseOrService,
    preferred_time: row.preferredTime,
    status: row.status,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

// POST /api/appointments
router.post('/', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const preferredUni = String(req.body?.preferred_uni || 'Not specified').trim();
    const courseOrService = String(req.body?.course_or_service || 'General Consultation').trim();
    const preferredTime = String(req.body?.preferred_time || 'Anytime (3:00 PM – 9:00 PM)').trim();

    if (!name || phone.length < 7) {
      res.status(400).json({ error: 'Please enter your full name and a valid mobile number.' });
      return;
    }

    let refCode = generateRefCode();
    for (let i = 0; i < 5; i++) {
      const [exists] = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(eq(appointments.refCode, refCode))
        .limit(1);
      if (!exists) break;
      refCode = generateRefCode();
    }

    const [saved] = await db
      .insert(appointments)
      .values({
        refCode,
        userId: req.user ? req.user.id : null,
        name,
        phone,
        preferredUni,
        courseOrService,
        preferredTime,
        status: 'pending',
      })
      .returning();

    const waMsg = encodeURIComponent(
      `Hello EduMigration! Ref: ${refCode}\nName: ${name}\nPhone: ${phone}\nCountry/Uni: ${preferredUni}\nCourse: ${courseOrService}\nPreferred Time: ${preferredTime}`
    );

    res.status(201).json({
      message: 'Appointment request saved successfully.',
      appointment: serializeAppointment(saved),
      ref_code: refCode,
      whatsapp_url: `https://wa.me/8801755040404?text=${waMsg}`,
    });
  } catch (err) {
    console.error('Appointment error:', err);
    res.status(500).json({ error: 'Unable to save appointment request.' });
  }
});

// GET /api/appointments/mine
router.get('/mine', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(appointments)
      .where(eq(appointments.userId, req.user!.id))
      .orderBy(desc(appointments.id));
    res.json({ appointments: rows.map(serializeAppointment) });
  } catch (err) {
    console.error('My appointments error:', err);
    res.status(500).json({ error: 'Unable to load appointments.' });
  }
});

export default router;
