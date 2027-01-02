const { queryAll } = require('../db');
const { getSiteSettings } = require('./settings');

let cachedHomePayload = null;
let cachedPageHtml = null;
let cachedAt = 0;
const CACHE_MS = 15000;

function expireStale() {
  if (Date.now() - cachedAt > CACHE_MS) clearPublicCache();
}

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
    image_url: row.image_url || '',
    is_featured: Boolean(row.is_featured),
  };
}

async function getCachedHomeData(db) {
  expireStale();
  if (cachedHomePayload) return cachedHomePayload;
  cachedAt = Date.now();

  const countries = await queryAll(
    db,
    'SELECT code, name, iso, flag FROM countries WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC'
  );
  const services = (await queryAll(db, 'SELECT label FROM services ORDER BY sort_order ASC, id ASC')).map(
    (r) => r.label
  );
  const ieltsSuccessList = await queryAll(
    db,
    `SELECT initials, name, band, track, course, badge, quote, img_url AS img, video_url
     FROM ielts_stories WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC`
  );
  const visaSuccessList = await queryAll(
    db,
    `SELECT initials, name, country, uni, degree, year, badge, quote, img_url AS img, video_url
     FROM visa_stories WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC`
  );
  const mentors = await queryAll(
    db,
    `SELECT id, slug, name, role, specialty, experience, bio, initials, avatar_color, image_url
     FROM mentors WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC`
  );
  const studentReviews = await queryAll(
    db,
    `SELECT name, \`desc\`, url, image_url FROM student_reviews WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC`
  );
  const universities = (
    await queryAll(db, 'SELECT * FROM universities WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC')
  ).map(formatUniversity);

  const mediaRows = await queryAll(
    db,
    `SELECT id, slot, title, title_bn, subtitle, subtitle_bn, image_url, link_url
     FROM site_media WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC`
  );
  const logo = mediaRows.find((m) => m.slot === 'logo') || null;
  const banners = mediaRows.filter((m) => m.slot === 'banner');
  const settings = await getSiteSettings(db);

  cachedHomePayload = {
    countries,
    services,
    ieltsSuccessList,
    visaSuccessList,
    mentors,
    studentReviews,
    universities,
    media: { logo, banners },
    settings,
  };
  return cachedHomePayload;
}

function getCachedHtml() {
  expireStale();
  return cachedPageHtml;
}

function setCachedHtml(html) {
  cachedPageHtml = html;
}

function clearPublicCache() {
  cachedHomePayload = null;
  cachedPageHtml = null;
}

module.exports = {
  formatUniversity,
  getCachedHomeData,
  getCachedHtml,
  setCachedHtml,
  clearPublicCache,
};
