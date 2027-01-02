const express = require('express');
const { getDb, queryAll } = require('../db');
const { getSiteSettings } = require('../lib/settings');

const router = express.Router();

function formatUniversity(row) {
  let degrees = [];
  try { degrees = JSON.parse(row.degrees_json || '[]'); } catch (_e) { degrees = []; }
  return {
    id: row.id,
    name: row.name,
    country: row.country,
    city: row.city,
    degrees,
    video: row.video_url || '',
    is_featured: Boolean(row.is_featured)
  };
}

// GET /api/public/home
router.get('/home', async (_req, res) => {
  try {
    const db = await getDb();
    const countries = await queryAll(db, 'SELECT code, name, iso, flag FROM countries ORDER BY sort_order ASC');
    const services = (await queryAll(db, 'SELECT label FROM services ORDER BY sort_order ASC')).map((r) => r.label);
    const ieltsSuccessList = await queryAll(
      db,
      `SELECT initials, name, band, track, course, badge, quote, img_url AS img
       FROM ielts_stories ORDER BY sort_order ASC`
    );
    const visaSuccessList = await queryAll(
      db,
      `SELECT initials, name, country, uni, degree, year, badge, quote, img_url AS img
       FROM visa_stories ORDER BY sort_order ASC`
    );
    const mentors = await queryAll(
      db,
      `SELECT id, slug, name, role, specialty, experience, bio, initials, avatar_color
       FROM mentors ORDER BY sort_order ASC`
    );
    const studentReviews = await queryAll(
      db,
      `SELECT name, \`desc\`, url FROM student_reviews ORDER BY sort_order ASC`
    );
    const universities = (await queryAll(
      db,
      `SELECT * FROM universities ORDER BY sort_order ASC`
    )).map(formatUniversity);

    const mediaRows = await queryAll(
      db,
      `SELECT id, slot, title, title_bn, subtitle, subtitle_bn, image_url, link_url
       FROM site_media WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC`
    );
    const logo = mediaRows.find((m) => m.slot === 'logo') || null;
    const banners = mediaRows.filter((m) => m.slot === 'banner');
    const settings = await getSiteSettings(db);

    return res.json({
      countries,
      services,
      ieltsSuccessList,
      visaSuccessList,
      mentors,
      studentReviews,
      universities,
      media: { logo, banners },
      settings
    });
  } catch (err) {
    console.error('Public home error:', err);
    return res.status(500).json({ error: 'Unable to load portal data.' });
  }
});

// GET /api/public/universities?country=&degree=&search=
router.get('/universities', async (req, res) => {
  try {
    const country = String(req.query.country || 'All').trim();
    const degree = String(req.query.degree || 'All').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    const db = await getDb();
    let rows = (await queryAll(db, 'SELECT * FROM universities ORDER BY sort_order ASC')).map(formatUniversity);

    if (country && country !== 'All') {
      rows = rows.filter((u) => u.country.toLowerCase() === country.toLowerCase());
    }
    if (degree && degree !== 'All') {
      rows = rows.filter((u) => u.degrees.includes(degree));
    }
    if (search) {
      rows = rows.filter(
        (u) =>
          u.name.toLowerCase().includes(search) ||
          u.country.toLowerCase().includes(search) ||
          u.city.toLowerCase().includes(search)
      );
    }

    return res.json({ universities: rows, total: rows.length });
  } catch (err) {
    console.error('Universities filter error:', err);
    return res.status(500).json({ error: 'Unable to fetch universities.' });
  }
});

module.exports = router;
