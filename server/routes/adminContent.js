const express = require('express');
const { getDb, queryAll, queryOne, run, withTransaction } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { deleteUploadedFile } = require('../lib/uploads');

const router = express.Router();
router.use(requireAdmin);

async function reorderTable(table, ids) {
  const cleanIds = Array.isArray(ids) ? ids.map(Number).filter(Boolean) : [];
  await withTransaction(async (txDb) => {
    for (let i = 0; i < cleanIds.length; i++) {
      await run(txDb, `UPDATE \`${table}\` SET sort_order = ? WHERE id = ?`, [i + 1, cleanIds[i]], false);
    }
  });
}

function makeSlug(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

function parseJsonSafe(str, fallback) {
  try { return JSON.parse(str || JSON.stringify(fallback)); } catch (_e) { return fallback; }
}

// ===========================================================================
// IELTS STORIES
// ===========================================================================
router.get('/ielts-stories', async (_req, res) => {
  const db = await getDb();
  const items = await queryAll(db, 'SELECT * FROM ielts_stories ORDER BY sort_order ASC, id ASC');
  res.json({ items: items.map((x) => ({ ...x, is_visible: Boolean(x.is_visible) })) });
});

router.post('/ielts-stories', async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const band = String(b.band || '').trim();
    if (!name || !band) return res.status(400).json({ error: 'Name and Band score are required.' });
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM ielts_stories');
    const ins = await run(
      db,
      `INSERT INTO ielts_stories (initials, name, band, track, course, badge, quote, img_url, video_url, is_visible, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(b.initials || name.slice(0, 2).toUpperCase()).trim(),
        name,
        band,
        String(b.track || 'IELTS Academic · 2026').trim(),
        String(b.course || 'IELTS Standard').trim(),
        String(b.badge || '').trim(),
        String(b.quote || '').trim(),
        String(b.img_url || '').trim(),
        String(b.video_url || '').trim(),
        b.is_visible === false ? 0 : 1,
        Number(maxRow?.m || 0) + 1
      ]
    );
    const item = await queryOne(db, 'SELECT * FROM ielts_stories WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'IELTS story added.', item: { ...item, is_visible: Boolean(item.is_visible) } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to add IELTS story.' });
  }
});

router.patch('/ielts-stories/reorder', async (req, res) => {
  await reorderTable('ielts_stories', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/ielts-stories/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM ielts_stories WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  const b = req.body || {};
  const nextImg = b.img_url !== undefined ? String(b.img_url).trim() : cur.img_url;
  if (nextImg !== cur.img_url) deleteUploadedFile(cur.img_url);
  await run(
    db,
    `UPDATE ielts_stories SET initials=?, name=?, band=?, track=?, course=?, badge=?, quote=?, img_url=?, video_url=?, is_visible=? WHERE id=?`,
    [
      b.initials !== undefined ? String(b.initials).trim() : cur.initials,
      b.name !== undefined ? String(b.name).trim() : cur.name,
      b.band !== undefined ? String(b.band).trim() : cur.band,
      b.track !== undefined ? String(b.track).trim() : cur.track,
      b.course !== undefined ? String(b.course).trim() : cur.course,
      b.badge !== undefined ? String(b.badge).trim() : cur.badge,
      b.quote !== undefined ? String(b.quote).trim() : cur.quote,
      nextImg,
      b.video_url !== undefined ? String(b.video_url).trim() : cur.video_url,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM ielts_stories WHERE id = ?', [id]);
  res.json({ message: 'IELTS story updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.delete('/ielts-stories/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT img_url FROM ielts_stories WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  await run(db, 'DELETE FROM ielts_stories WHERE id = ?', [id]);
  deleteUploadedFile(cur.img_url);
  res.json({ message: 'IELTS story deleted.' });
});

// ===========================================================================
// VISA STORIES
// ===========================================================================
router.get('/visa-stories', async (_req, res) => {
  const db = await getDb();
  const items = await queryAll(db, 'SELECT * FROM visa_stories ORDER BY sort_order ASC, id ASC');
  res.json({ items: items.map((x) => ({ ...x, is_visible: Boolean(x.is_visible) })) });
});

router.post('/visa-stories', async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const country = String(b.country || '').trim();
    const uni = String(b.uni || '').trim();
    if (!name || !country || !uni) return res.status(400).json({ error: 'Name, Country, and University are required.' });
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM visa_stories');
    const ins = await run(
      db,
      `INSERT INTO visa_stories (initials, name, country, uni, degree, year, badge, quote, img_url, video_url, is_visible, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(b.initials || name.slice(0, 2).toUpperCase()).trim(),
        name, country, uni,
        String(b.degree || '').trim(),
        String(b.year || '2026').trim(),
        String(b.badge || '').trim(),
        String(b.quote || '').trim(),
        String(b.img_url || '').trim(),
        String(b.video_url || '').trim(),
        b.is_visible === false ? 0 : 1,
        Number(maxRow?.m || 0) + 1
      ]
    );
    const item = await queryOne(db, 'SELECT * FROM visa_stories WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'Visa story added.', item: { ...item, is_visible: Boolean(item.is_visible) } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to add Visa story.' });
  }
});

router.patch('/visa-stories/reorder', async (req, res) => {
  await reorderTable('visa_stories', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/visa-stories/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM visa_stories WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  const b = req.body || {};
  const nextImg = b.img_url !== undefined ? String(b.img_url).trim() : cur.img_url;
  if (nextImg !== cur.img_url) deleteUploadedFile(cur.img_url);
  await run(
    db,
    `UPDATE visa_stories SET initials=?, name=?, country=?, uni=?, degree=?, year=?, badge=?, quote=?, img_url=?, video_url=?, is_visible=? WHERE id=?`,
    [
      b.initials !== undefined ? String(b.initials).trim() : cur.initials,
      b.name !== undefined ? String(b.name).trim() : cur.name,
      b.country !== undefined ? String(b.country).trim() : cur.country,
      b.uni !== undefined ? String(b.uni).trim() : cur.uni,
      b.degree !== undefined ? String(b.degree).trim() : cur.degree,
      b.year !== undefined ? String(b.year).trim() : cur.year,
      b.badge !== undefined ? String(b.badge).trim() : cur.badge,
      b.quote !== undefined ? String(b.quote).trim() : cur.quote,
      nextImg,
      b.video_url !== undefined ? String(b.video_url).trim() : cur.video_url,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM visa_stories WHERE id = ?', [id]);
  res.json({ message: 'Visa story updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.delete('/visa-stories/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT img_url FROM visa_stories WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  await run(db, 'DELETE FROM visa_stories WHERE id = ?', [id]);
  deleteUploadedFile(cur.img_url);
  res.json({ message: 'Visa story deleted.' });
});

// ===========================================================================
// MENTORS
// ===========================================================================
router.get('/mentors', async (_req, res) => {
  const db = await getDb();
  const items = await queryAll(db, 'SELECT * FROM mentors ORDER BY sort_order ASC, id ASC');
  res.json({ items: items.map((x) => ({ ...x, is_visible: Boolean(x.is_visible) })) });
});

router.post('/mentors', async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const role = String(b.role || '').trim();
    if (!name || !role) return res.status(400).json({ error: 'Name and Role are required.' });
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM mentors');
    const slug = `${makeSlug(name)}-${Date.now().toString(36)}`;
    const ins = await run(
      db,
      `INSERT INTO mentors (slug, name, role, specialty, experience, bio, initials, avatar_color, image_url, is_visible, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug, name, role,
        String(b.specialty || '').trim(),
        String(b.experience || '').trim(),
        String(b.bio || '').trim(),
        String(b.initials || name.slice(0, 2).toUpperCase()).trim(),
        String(b.avatar_color || '#128BFF').trim(),
        String(b.image_url || '').trim(),
        b.is_visible === false ? 0 : 1,
        Number(maxRow?.m || 0) + 1
      ]
    );
    const item = await queryOne(db, 'SELECT * FROM mentors WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'Mentor added.', item: { ...item, is_visible: Boolean(item.is_visible) } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to add mentor.' });
  }
});

router.patch('/mentors/reorder', async (req, res) => {
  await reorderTable('mentors', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/mentors/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM mentors WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  const b = req.body || {};
  const nextImg = b.image_url !== undefined ? String(b.image_url).trim() : cur.image_url;
  if (nextImg !== cur.image_url) deleteUploadedFile(cur.image_url);
  await run(
    db,
    `UPDATE mentors SET name=?, role=?, specialty=?, experience=?, bio=?, initials=?, image_url=?, is_visible=? WHERE id=?`,
    [
      b.name !== undefined ? String(b.name).trim() : cur.name,
      b.role !== undefined ? String(b.role).trim() : cur.role,
      b.specialty !== undefined ? String(b.specialty).trim() : cur.specialty,
      b.experience !== undefined ? String(b.experience).trim() : cur.experience,
      b.bio !== undefined ? String(b.bio).trim() : cur.bio,
      b.initials !== undefined ? String(b.initials).trim() : cur.initials,
      nextImg,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM mentors WHERE id = ?', [id]);
  res.json({ message: 'Mentor updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.delete('/mentors/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT image_url FROM mentors WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  await run(db, 'DELETE FROM mentors WHERE id = ?', [id]);
  deleteUploadedFile(cur.image_url);
  res.json({ message: 'Mentor deleted.' });
});

// ===========================================================================
// STUDENT REVIEWS
// ===========================================================================
router.get('/reviews', async (_req, res) => {
  const db = await getDb();
  const items = await queryAll(db, 'SELECT * FROM student_reviews ORDER BY sort_order ASC, id ASC');
  res.json({ items: items.map((x) => ({ ...x, is_visible: Boolean(x.is_visible) })) });
});

router.post('/reviews', async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const url = String(b.url || '').trim();
    if (!name || !url) return res.status(400).json({ error: 'Title and YouTube URL are required.' });
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM student_reviews');
    const ins = await run(
      db,
      `INSERT INTO student_reviews (name, \`desc\`, url, image_url, is_visible, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
      [name, String(b.desc || '').trim(), url, String(b.image_url || '').trim(), b.is_visible === false ? 0 : 1, Number(maxRow?.m || 0) + 1]
    );
    const item = await queryOne(db, 'SELECT * FROM student_reviews WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'Review added.', item: { ...item, is_visible: Boolean(item.is_visible) } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to add review.' });
  }
});

router.patch('/reviews/reorder', async (req, res) => {
  await reorderTable('student_reviews', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/reviews/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM student_reviews WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  const b = req.body || {};
  const nextImg = b.image_url !== undefined ? String(b.image_url).trim() : cur.image_url;
  if (nextImg !== cur.image_url) deleteUploadedFile(cur.image_url);
  await run(
    db,
    `UPDATE student_reviews SET name=?, \`desc\`=?, url=?, image_url=?, is_visible=? WHERE id=?`,
    [
      b.name !== undefined ? String(b.name).trim() : cur.name,
      b.desc !== undefined ? String(b.desc).trim() : cur.desc,
      b.url !== undefined ? String(b.url).trim() : cur.url,
      nextImg,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM student_reviews WHERE id = ?', [id]);
  res.json({ message: 'Review updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.delete('/reviews/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT image_url FROM student_reviews WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  await run(db, 'DELETE FROM student_reviews WHERE id = ?', [id]);
  deleteUploadedFile(cur.image_url);
  res.json({ message: 'Review deleted.' });
});

// ===========================================================================
// UNIVERSITIES
// ===========================================================================
router.get('/universities', async (_req, res) => {
  const db = await getDb();
  const items = await queryAll(db, 'SELECT * FROM universities ORDER BY sort_order ASC, id ASC');
  res.json({
    items: items.map((u) => ({
      ...u,
      degrees: parseJsonSafe(u.degrees_json, []),
      is_featured: Boolean(u.is_featured),
      is_visible: Boolean(u.is_visible)
    }))
  });
});

router.post('/universities', async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const country = String(b.country || '').trim();
    const city = String(b.city || '').trim();
    if (!name || !country) return res.status(400).json({ error: 'University name and country are required.' });
    const degrees = Array.isArray(b.degrees)
      ? b.degrees
      : String(b.degrees || 'Bachelor, Masters').split(',').map((s) => s.trim()).filter(Boolean);
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM universities');
    const ins = await run(
      db,
      `INSERT INTO universities (name, country, city, degrees_json, video_url, image_url, is_featured, is_visible, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, country, city, JSON.stringify(degrees), String(b.video_url || '').trim(), String(b.image_url || '').trim(), b.is_featured ? 1 : 0, b.is_visible === false ? 0 : 1, Number(maxRow?.m || 0) + 1]
    );
    const item = await queryOne(db, 'SELECT * FROM universities WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'University added.', item: { ...item, degrees, is_featured: Boolean(item.is_featured), is_visible: Boolean(item.is_visible) } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to add university.' });
  }
});

router.patch('/universities/reorder', async (req, res) => {
  await reorderTable('universities', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/universities/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM universities WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  const b = req.body || {};
  const nextImg = b.image_url !== undefined ? String(b.image_url).trim() : cur.image_url;
  if (nextImg !== cur.image_url) deleteUploadedFile(cur.image_url);
  const degreesJson = b.degrees !== undefined
    ? JSON.stringify(Array.isArray(b.degrees) ? b.degrees : String(b.degrees).split(',').map((s) => s.trim()).filter(Boolean))
    : cur.degrees_json;
  await run(
    db,
    `UPDATE universities SET name=?, country=?, city=?, degrees_json=?, video_url=?, image_url=?, is_featured=?, is_visible=? WHERE id=?`,
    [
      b.name !== undefined ? String(b.name).trim() : cur.name,
      b.country !== undefined ? String(b.country).trim() : cur.country,
      b.city !== undefined ? String(b.city).trim() : cur.city,
      degreesJson,
      b.video_url !== undefined ? String(b.video_url).trim() : cur.video_url,
      nextImg,
      b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : cur.is_featured,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM universities WHERE id = ?', [id]);
  res.json({ message: 'University updated.', item: { ...item, degrees: parseJsonSafe(item.degrees_json, []), is_featured: Boolean(item.is_featured), is_visible: Boolean(item.is_visible) } });
});

router.delete('/universities/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT image_url FROM universities WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  await run(db, 'DELETE FROM universities WHERE id = ?', [id]);
  deleteUploadedFile(cur.image_url);
  res.json({ message: 'University deleted.' });
});

// ===========================================================================
// COUNTRIES
// ===========================================================================
router.get('/countries', async (_req, res) => {
  const db = await getDb();
  const items = await queryAll(db, 'SELECT * FROM countries ORDER BY sort_order ASC, id ASC');
  res.json({ items: items.map((x) => ({ ...x, is_visible: Boolean(x.is_visible) })) });
});

router.post('/countries', async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const code = String(b.code || name).trim();
    const iso = String(b.iso || '').trim().toLowerCase();
    const flag = String(b.flag || '').trim();
    if (!name || !iso) return res.status(400).json({ error: 'Country name and ISO code (e.g. gb, us, my) are required.' });
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM countries');
    const ins = await run(
      db,
      `INSERT INTO countries (code, name, iso, flag, is_visible, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
      [code, name, iso, flag || '🌍', b.is_visible === false ? 0 : 1, Number(maxRow?.m || 0) + 1]
    );
    const item = await queryOne(db, 'SELECT * FROM countries WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'Country added.', item: { ...item, is_visible: Boolean(item.is_visible) } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to add country.' });
  }
});

router.patch('/countries/reorder', async (req, res) => {
  await reorderTable('countries', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/countries/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM countries WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Not found.' });
  const b = req.body || {};
  await run(
    db,
    `UPDATE countries SET code=?, name=?, iso=?, flag=?, is_visible=? WHERE id=?`,
    [
      b.code !== undefined ? String(b.code).trim() : cur.code,
      b.name !== undefined ? String(b.name).trim() : cur.name,
      b.iso !== undefined ? String(b.iso).trim().toLowerCase() : cur.iso,
      b.flag !== undefined ? String(b.flag).trim() : cur.flag,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM countries WHERE id = ?', [id]);
  res.json({ message: 'Country updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.delete('/countries/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  await run(db, 'DELETE FROM countries WHERE id = ?', [id]);
  res.json({ message: 'Country deleted.' });
});

// ===========================================================================
// PHASE 5: COURSES, MODULES, LESSONS, ASSIGNMENTS & MOCK TESTS
// ===========================================================================
router.get('/courses', async (_req, res) => {
  const db = await getDb();
  const rows = await queryAll(db, 'SELECT * FROM courses ORDER BY sort_order ASC, id ASC');
  const items = await Promise.all(rows.map(async (c) => {
    const mods = await queryAll(db, 'SELECT * FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC, id ASC', [c.id]);
    const modules = await Promise.all(mods.map(async (m) => ({
      ...m,
      lessons: await queryAll(db, 'SELECT * FROM course_lessons WHERE module_id = ? ORDER BY sort_order ASC, id ASC', [m.id])
    })));
    const assignments = await queryAll(db, 'SELECT * FROM course_assignments WHERE course_id = ? ORDER BY sort_order ASC, id ASC', [c.id]);
    return {
      ...c,
      benefits: parseJsonSafe(c.benefits_json, []),
      extra_features: parseJsonSafe(c.extra_features_json, []),
      online_enrollment: Boolean(c.online_enrollment),
      is_visible: Boolean(c.is_visible),
      modules,
      assignments
    };
  }));
  res.json({ items });
});

router.post('/courses', async (req, res) => {
  try {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Course title is required.' });
    const db = await getDb();
    const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM courses');
    const slug = b.slug ? makeSlug(b.slug) : makeSlug(title);
    const ins = await run(
      db,
      `INSERT INTO courses (slug, title, category, level, duration, schedule, price_label, fee_bdt, short_desc, overview, benefits_json, image_url, is_visible, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug, title,
        String(b.category || 'IELTS Preparation').trim(),
        String(b.level || 'All Levels').trim(),
        String(b.duration || '').trim(),
        String(b.schedule || '').trim(),
        String(b.price_label || 'Contact Us').trim(),
        Number(b.fee_bdt || 0),
        String(b.short_desc || '').trim(),
        String(b.overview || '').trim(),
        JSON.stringify(Array.isArray(b.benefits) ? b.benefits : []),
        String(b.image_url || '').trim(),
        b.is_visible === false ? 0 : 1,
        Number(maxRow?.m || 0) + 1
      ]
    );
    const item = await queryOne(db, 'SELECT * FROM courses WHERE id = ?', [ins.lastInsertRowid]);
    res.status(201).json({ message: 'Course created.', item });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to create course.' });
  }
});

router.patch('/courses/reorder', async (req, res) => {
  await reorderTable('courses', req.body?.ids);
  res.json({ message: 'Order updated.' });
});

router.put('/courses/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM courses WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Course not found.' });
  const b = req.body || {};
  const next = {};
  ['title', 'title_bn', 'category', 'level', 'duration', 'schedule', 'price_label', 'short_desc', 'short_desc_bn', 'overview',
    'total_classes', 'assessments_info', 'workshops_info', 'mock_tests_info', 'image_url'].forEach((k) => {
    if (b[k] !== undefined) next[k] = String(b[k]).trim();
  });
  if (next.title === '') return res.status(400).json({ error: 'Course title is required.' });
  if (b.fee_bdt !== undefined) {
    next.fee_bdt = Math.max(0, Math.round(Number(b.fee_bdt) || 0));
    next.price_label = next.fee_bdt ? `BDT ${next.fee_bdt.toLocaleString('en-US')}` : 'Contact Us';
  }
  if (b.extra_features !== undefined) {
    next.extra_features_json = JSON.stringify(String(b.extra_features).split('\n').map((x) => x.trim()).filter(Boolean));
  }
  if (b.online_enrollment !== undefined) next.online_enrollment = b.online_enrollment ? 1 : 0;
  if (b.is_visible !== undefined) next.is_visible = b.is_visible ? 1 : 0;
  const keys = Object.keys(next);
  if (keys.length) {
    await run(db, `UPDATE courses SET ${keys.map((k) => `${k}=?`).join(', ')} WHERE id=?`, [...keys.map((k) => next[k]), id]);
  }
  if (next.image_url !== undefined && next.image_url !== cur.image_url) deleteUploadedFile(cur.image_url);
  const item = await queryOne(db, 'SELECT * FROM courses WHERE id = ?', [id]);
  res.json({ message: 'Course updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.delete('/courses/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT image_url FROM courses WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Course not found.' });
  await run(db, 'DELETE FROM courses WHERE id = ?', [id]);
  deleteUploadedFile(cur.image_url);
  res.json({ message: 'Course deleted.' });
});

// Modules & Lessons
router.post('/courses/:courseId/modules', async (req, res) => {
  const courseId = Number(req.params.courseId);
  const title = String(req.body?.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Module title is required.' });
  const db = await getDb();
  const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM course_modules WHERE course_id = ?', [courseId]);
  const ins = await run(
    db,
    'INSERT INTO course_modules (course_id, title, description, sort_order) VALUES (?, ?, ?, ?)',
    [courseId, title, String(req.body?.description || '').trim(), Number(maxRow?.m || 0) + 1]
  );
  const item = await queryOne(db, 'SELECT * FROM course_modules WHERE id = ?', [ins.lastInsertRowid]);
  res.status(201).json({ message: 'Module added.', item });
});

router.delete('/modules/:id', async (req, res) => {
  const db = await getDb();
  await run(db, 'DELETE FROM course_modules WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Module deleted.' });
});

router.post('/modules/:moduleId/lessons', async (req, res) => {
  const moduleId = Number(req.params.moduleId);
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Lesson title is required.' });
  const db = await getDb();
  const mod = await queryOne(db, 'SELECT course_id FROM course_modules WHERE id = ?', [moduleId]);
  if (!mod) return res.status(404).json({ error: 'Module not found.' });
  const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM course_lessons WHERE module_id = ?', [moduleId]);
  const ins = await run(
    db,
    `INSERT INTO course_lessons (module_id, course_id, title, lesson_type, duration_min, resource_url, summary, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [moduleId, mod.course_id, title, String(b.lesson_type || 'video').trim(), Number(b.duration_min || 30), String(b.resource_url || '').trim(), String(b.summary || '').trim(), Number(maxRow?.m || 0) + 1]
  );
  const item = await queryOne(db, 'SELECT * FROM course_lessons WHERE id = ?', [ins.lastInsertRowid]);
  res.status(201).json({ message: 'Lesson added.', item });
});

router.patch('/lessons/reorder', async (req, res) => {
  await reorderTable('course_lessons', req.body?.ids);
  res.json({ message: 'Lesson order updated.' });
});

router.put('/lessons/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM course_lessons WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Lesson not found.' });
  const b = req.body || {};
  await run(
    db,
    `UPDATE course_lessons SET title=?, lesson_type=?, duration_min=?, resource_url=?, summary=? WHERE id=?`,
    [
      b.title !== undefined ? String(b.title).trim() : cur.title,
      b.lesson_type !== undefined ? String(b.lesson_type).trim() : cur.lesson_type,
      b.duration_min !== undefined ? Number(b.duration_min) : cur.duration_min,
      b.resource_url !== undefined ? String(b.resource_url).trim() : cur.resource_url,
      b.summary !== undefined ? String(b.summary).trim() : cur.summary,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM course_lessons WHERE id = ?', [id]);
  res.json({ message: 'Lesson updated.', item });
});

router.delete('/lessons/:id', async (req, res) => {
  const db = await getDb();
  await run(db, 'DELETE FROM course_lessons WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Lesson deleted.' });
});

// Assignments
router.post('/courses/:courseId/assignments', async (req, res) => {
  const courseId = Number(req.params.courseId);
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const instructions = String(b.instructions || '').trim();
  if (!title || !instructions) return res.status(400).json({ error: 'Assignment title and instructions are required.' });
  const db = await getDb();
  const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM course_assignments WHERE course_id = ?', [courseId]);
  const ins = await run(
    db,
    `INSERT INTO course_assignments (course_id, title, instructions, due_label, max_score, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [courseId, title, instructions, String(b.due_label || 'Self-paced').trim(), Number(b.max_score || 100), Number(maxRow?.m || 0) + 1]
  );
  const item = await queryOne(db, 'SELECT * FROM course_assignments WHERE id = ?', [ins.lastInsertRowid]);
  res.status(201).json({ message: 'Assignment added.', item });
});

router.delete('/assignments/:id', async (req, res) => {
  const db = await getDb();
  await run(db, 'DELETE FROM course_assignments WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Assignment deleted.' });
});

// Mock Tests & Questions
router.get('/mock-tests', async (_req, res) => {
  const db = await getDb();
  const tests = await queryAll(db, 'SELECT * FROM mock_tests ORDER BY sort_order ASC, id ASC');
  const items = await Promise.all(tests.map(async (t) => ({
    ...t,
    instructions: parseJsonSafe(t.instructions_json, []),
    is_visible: Boolean(t.is_visible),
    questions: (await queryAll(db, 'SELECT * FROM mock_test_questions WHERE mock_test_id = ? ORDER BY sort_order ASC, id ASC', [t.id]))
      .map((q) => ({ ...q, options: parseJsonSafe(q.options_json, []) }))
  })));
  res.json({ items });
});

router.put('/mock-tests/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM mock_tests WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Mock test not found.' });
  const b = req.body || {};
  await run(
    db,
    `UPDATE mock_tests SET title=?, subtitle=?, description=?, duration_minutes=?, context_title=?, context_text=?, is_visible=? WHERE id=?`,
    [
      b.title !== undefined ? String(b.title).trim() : cur.title,
      b.subtitle !== undefined ? String(b.subtitle).trim() : cur.subtitle,
      b.description !== undefined ? String(b.description).trim() : cur.description,
      b.duration_minutes !== undefined ? Number(b.duration_minutes) : cur.duration_minutes,
      b.context_title !== undefined ? String(b.context_title).trim() : cur.context_title,
      b.context_text !== undefined ? String(b.context_text).trim() : cur.context_text,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : cur.is_visible,
      id
    ]
  );
  const item = await queryOne(db, 'SELECT * FROM mock_tests WHERE id = ?', [id]);
  res.json({ message: 'Mock test updated.', item: { ...item, is_visible: Boolean(item.is_visible) } });
});

router.post('/mock-tests/:testId/questions', async (req, res) => {
  const testId = Number(req.params.testId);
  const b = req.body || {};
  const prompt = String(b.prompt || '').trim();
  const correct = String(b.correct_answer || '').trim();
  const options = Array.isArray(b.options) ? b.options : String(b.options || '').split('|').map((s) => s.trim()).filter(Boolean);
  if (!prompt || !correct || options.length < 2) {
    return res.status(400).json({ error: 'Prompt, at least 2 options (separated by |), and correct answer are required.' });
  }
  const db = await getDb();
  const maxRow = await queryOne(db, 'SELECT MAX(sort_order) AS m FROM mock_test_questions WHERE mock_test_id = ?', [testId]);
  const ins = await run(
    db,
    `INSERT INTO mock_test_questions (mock_test_id, section_label, prompt, options_json, correct_answer, explanation, skill_tag, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [testId, String(b.section_label || 'Section 1').trim(), prompt, JSON.stringify(options), correct, String(b.explanation || '').trim(), String(b.skill_tag || 'General').trim(), Number(maxRow?.m || 0) + 1]
  );
  const cnt = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM mock_test_questions WHERE mock_test_id = ?', [testId]);
  await run(db, 'UPDATE mock_tests SET total_questions = ? WHERE id = ?', [Number(cnt?.cnt || 0), testId]);
  const item = await queryOne(db, 'SELECT * FROM mock_test_questions WHERE id = ?', [ins.lastInsertRowid]);
  res.status(201).json({ message: 'Question added.', item });
});

router.patch('/mock-questions/reorder', async (req, res) => {
  await reorderTable('mock_test_questions', req.body?.ids);
  res.json({ message: 'Question order updated.' });
});

router.delete('/mock-questions/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT mock_test_id FROM mock_test_questions WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Question not found.' });
  await run(db, 'DELETE FROM mock_test_questions WHERE id = ?', [id]);
  const cnt = await queryOne(db, 'SELECT COUNT(*) AS cnt FROM mock_test_questions WHERE mock_test_id = ?', [cur.mock_test_id]);
  await run(db, 'UPDATE mock_tests SET total_questions = ? WHERE id = ?', [Number(cnt?.cnt || 0), cur.mock_test_id]);
  res.json({ message: 'Question deleted.' });
});

function editRoute(path, table, columns, numeric = []) {
  router.put(path, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const db = await getDb();
      const cur = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [id]);
      if (!cur) return res.status(404).json({ error: 'Not found.' });
      const b = req.body || {};
      const keys = columns.filter((k) => b[k] !== undefined);
      const values = keys.map((k) => (numeric.includes(k) ? Number(b[k]) || 0 : String(b[k]).trim()));
      if (keys.length) {
        await run(db, `UPDATE ${table} SET ${keys.map((k) => `${k}=?`).join(', ')} WHERE id=?`, [...values, id]);
      }
      res.json({ message: 'Updated.' });
    } catch (err) {
      console.error('Edit error:', err);
      res.status(400).json({ error: 'Unable to save changes.' });
    }
  });
}
editRoute('/modules/:id', 'course_modules', ['title', 'description']);
editRoute('/assignments/:id', 'course_assignments', ['title', 'instructions', 'due_label', 'max_score'], ['max_score']);

router.put('/mock-questions/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const cur = await queryOne(db, 'SELECT * FROM mock_test_questions WHERE id = ?', [id]);
  if (!cur) return res.status(404).json({ error: 'Question not found.' });
  const b = req.body || {};
  const prompt = String(b.prompt ?? cur.prompt).trim();
  const correct = String(b.correct_answer ?? cur.correct_answer).trim();
  const options = b.options !== undefined
    ? String(b.options).split('|').map((x) => x.trim()).filter(Boolean)
    : parseJsonSafe(cur.options_json, []);
  if (!prompt || options.length < 2 || !options.includes(correct)) {
    return res.status(400).json({ error: 'Enter a prompt, at least 2 options, and an answer that matches one option exactly.' });
  }
  await run(
    db,
    'UPDATE mock_test_questions SET section_label=?, prompt=?, options_json=?, correct_answer=?, explanation=? WHERE id=?',
    [String(b.section_label ?? cur.section_label).trim(), prompt, JSON.stringify(options), correct, String(b.explanation ?? cur.explanation).trim(), id]
  );
  res.json({ message: 'Question updated.' });
});

module.exports = router;
