const express = require('express');
const { getDb, queryAll } = require('../db');
const { formatUniversity, getCachedHomeData } = require('../lib/publicCache');

const router = express.Router();

// GET /api/public/home (served from in-memory cache, cleared on admin edits)
router.get('/home', async (_req, res) => {
  try {
    const db = await getDb();
    const payload = await getCachedHomeData(db);
    return res.json(payload);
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
    let rows = (await queryAll(db, 'SELECT * FROM universities WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC')).map(formatUniversity);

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
