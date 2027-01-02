const express = require('express');
const { getDb, queryAll, queryOne, run } = require('../db');
const { optionalAuth, requireAuth } = require('../middleware/auth');

const router = express.Router();

function generateRefCode() {
  return 'EDU-' + Math.floor(100000 + Math.random() * 900000);
}

// POST /api/appointments — Save Consultation / Course Registration Request
router.post('/', optionalAuth, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const preferredUni = String(req.body.preferred_uni || 'Not specified').trim();
    const courseOrService = String(req.body.course_or_service || 'General Consultation').trim();
    const preferredTime = String(req.body.preferred_time || 'Anytime (3:00 PM – 9:00 PM)').trim();

    if (!name || phone.length < 7) {
      return res.status(400).json({
        error: 'Please enter your full name and a valid mobile number.'
      });
    }

    const db = await getDb();
    let refCode = generateRefCode();
    while (await queryOne(db, 'SELECT id FROM appointments WHERE ref_code = ?', [refCode])) {
      refCode = generateRefCode();
    }

    const userId = req.user ? req.user.id : null;
    const insertRes = await run(
      db,
      `INSERT INTO appointments (ref_code, user_id, name, phone, preferred_uni, course_or_service, preferred_time, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [refCode, userId, name, phone, preferredUni, courseOrService, preferredTime]
    );

    const saved = await queryOne(db, 'SELECT * FROM appointments WHERE id = ?', [insertRes.lastInsertRowid]);
    const waMsg = encodeURIComponent(
      `Hello EduMigration! Ref: ${refCode}\nName: ${name}\nPhone: ${phone}\nCountry/Uni: ${preferredUni}\nCourse: ${courseOrService}\nPreferred Time: ${preferredTime}`
    );

    return res.status(201).json({
      message: 'Appointment request saved successfully.',
      appointment: saved,
      ref_code: refCode,
      whatsapp_url: `https://wa.me/8801755040404?text=${waMsg}`
    });
  } catch (err) {
    console.error('Appointment error:', err);
    return res.status(500).json({ error: 'Unable to save appointment request.' });
  }
});

// GET /api/appointments/mine — Authenticated student's appointments
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const appointments = await queryAll(
      db,
      `SELECT * FROM appointments WHERE user_id = ? ORDER BY id DESC`,
      [req.user.id]
    );
    return res.json({ appointments });
  } catch (err) {
    console.error('My appointments error:', err);
    return res.status(500).json({ error: 'Unable to load appointments.' });
  }
});

module.exports = router;
