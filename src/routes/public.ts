import { asc } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../db/index.ts';
import {
  countries,
  ieltsStories,
  mentors,
  services,
  studentReviews,
  universities,
  visaStories,
} from '../db/schema.ts';

const router = Router();

function formatUniversity(row: typeof universities.$inferSelect) {
  let degrees: string[] = [];
  try {
    degrees = JSON.parse(row.degreesJson || '[]');
  } catch (_e) {
    degrees = [];
  }
  return {
    id: row.id,
    name: row.name,
    country: row.country,
    city: row.city,
    degrees,
    video: row.videoUrl || '',
    is_featured: Boolean(row.isFeatured),
  };
}

// GET /api/public/home
router.get('/home', async (_req, res: Response) => {
  try {
    const [
      countryRows,
      serviceRows,
      ieltsRows,
      visaRows,
      mentorRows,
      reviewRows,
      universityRows,
    ] = await Promise.all([
      db
        .select({
          code: countries.code,
          name: countries.name,
          iso: countries.iso,
          flag: countries.flag,
        })
        .from(countries)
        .orderBy(asc(countries.sortOrder)),
      db.select({ label: services.label }).from(services).orderBy(asc(services.sortOrder)),
      db
        .select({
          initials: ieltsStories.initials,
          name: ieltsStories.name,
          band: ieltsStories.band,
          track: ieltsStories.track,
          course: ieltsStories.course,
          badge: ieltsStories.badge,
          quote: ieltsStories.quote,
          img: ieltsStories.imgUrl,
        })
        .from(ieltsStories)
        .orderBy(asc(ieltsStories.sortOrder)),
      db
        .select({
          initials: visaStories.initials,
          name: visaStories.name,
          country: visaStories.country,
          uni: visaStories.uni,
          degree: visaStories.degree,
          year: visaStories.year,
          badge: visaStories.badge,
          quote: visaStories.quote,
          img: visaStories.imgUrl,
        })
        .from(visaStories)
        .orderBy(asc(visaStories.sortOrder)),
      db
        .select({
          id: mentors.id,
          slug: mentors.slug,
          name: mentors.name,
          role: mentors.role,
          specialty: mentors.specialty,
          experience: mentors.experience,
          bio: mentors.bio,
          initials: mentors.initials,
          avatar_color: mentors.avatarColor,
        })
        .from(mentors)
        .orderBy(asc(mentors.sortOrder)),
      db
        .select({
          name: studentReviews.name,
          desc: studentReviews.desc,
          url: studentReviews.url,
        })
        .from(studentReviews)
        .orderBy(asc(studentReviews.sortOrder)),
      db.select().from(universities).orderBy(asc(universities.sortOrder)),
    ]);

    res.json({
      countries: countryRows,
      services: serviceRows.map((r) => r.label),
      ieltsSuccessList: ieltsRows,
      visaSuccessList: visaRows,
      mentors: mentorRows,
      studentReviews: reviewRows,
      universities: universityRows.map(formatUniversity),
    });
  } catch (err) {
    console.error('Public home error:', err);
    res.status(500).json({ error: 'Unable to load portal data.' });
  }
});

// GET /api/public/universities?country=&degree=&search=
router.get('/universities', async (req, res: Response) => {
  try {
    const country = String(req.query.country || 'All').trim();
    const degree = String(req.query.degree || 'All').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    const raw = await db.select().from(universities).orderBy(asc(universities.sortOrder));
    let rows = raw.map(formatUniversity);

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

    res.json({ universities: rows, total: rows.length });
  } catch (err) {
    console.error('Universities filter error:', err);
    res.status(500).json({ error: 'Unable to fetch universities.' });
  }
});

export default router;
