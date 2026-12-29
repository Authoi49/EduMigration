# Content To-Do: Sample & Placeholder Data

All courses, partner universities, and IELTS mock tests have been kept intact.  
This file lists every **sample, generic, or placeholder** item currently in the codebase so you can replace it with real EduMigration content.

---

## 1. Sample / Placeholder Content Inventory

### A. IELTS Success Stories (`placehold.co` images + sample quotes)
- **Database seeders:** `IELTS_STORIES` in [src/db/seed.ts](file:///Users/alif/code/EDUMIGRATION/EduMigration/src/db/seed.ts) and [server/seed.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/server/seed.js)
- **Frontend fallback:** `ieltsSuccessList` in [js/page/data.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/js/page/data.js)
- **Items (4):**
  1. `Tasnim Tabassum Oishi` (Band `8.5`) — `https://placehold.co/240x160/0F3D75/FFFFFF?text=IELTS+Reel`
  2. `Sabbir Hossain` (Band `7.5`) — `https://placehold.co/240x160/0D9488/FFFFFF?text=IELTS+Reel`
  3. `Nusrat Nipa` (Band `7.5`) — `https://placehold.co/240x160/0B2D59/FFFFFF?text=IELTS+Reel`
  4. `Jannatul Ferdous` (Band `7.0`) — `https://placehold.co/240x160/0A70D6/FFFFFF?text=IELTS+Reel`

### B. Visa Success Stories (`placehold.co` images + sample quotes)
- **Database seeders:** `VISA_STORIES` in [src/db/seed.ts](file:///Users/alif/code/EDUMIGRATION/EduMigration/src/db/seed.ts) and [server/seed.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/server/seed.js)
- **Frontend fallback:** `visaSuccessList` in [js/page/data.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/js/page/data.js)
- **Items (4):**
  1. `Arisha Hossain Rakhi` (UK — University of Greenwich) — `https://placehold.co/260x170/0B4782/FFFFFF?text=EduMigration`
  2. `Nusrat Jahan Mim` (South Korea — Korea University) — `https://placehold.co/260x170/0F3D75/FFFFFF?text=Korea+Uni`
  3. `Anoy Chowdhury` (Malaysia — APU) — `https://placehold.co/260x170/0A70D6/FFFFFF?text=APU+Campus`
  4. `Tahsan Ahmed` (Canada — Seneca Polytechnic) — `https://placehold.co/260x170/059669/FFFFFF?text=Canada+Visa`

### C. Mentors Panel (Generic placeholder titles)
- **Database seeders:** `MENTORS` in [src/db/seed.ts](file:///Users/alif/code/EDUMIGRATION/EduMigration/src/db/seed.ts) and [server/seed.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/server/seed.js)
- **Frontend fallback:** `mentors` in [js/page/data.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/js/page/data.js)
- **Items (3):**
  1. `Senior IELTS Instructor` (`IELTS & Spoken English Lead`)
  2. `Head of Global Admissions` (`International Admission Advisor`)
  3. `Visa Compliance Specialist` (`Student Visa & Pre-Departure`)

### D. Student Video Reviews
- **Database seeders:** `STUDENT_REVIEWS` in [src/db/seed.ts](file:///Users/alif/code/EDUMIGRATION/EduMigration/src/db/seed.ts) and [server/seed.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/server/seed.js)
- **Frontend fallback:** `studentReviews` in [js/page/data.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/js/page/data.js)
- **Items (4):** University of Malaya (UM), IIUM Campus Shorts, UKM, UPM YouTube links — verify these are the exact student testimonial videos you want featured.

### E. Unused Image Files
- `public/assets/aistudio/` contains **20 PNG files** (~1.3 MB total) that are **not referenced** anywhere in the HTML, CSS, JS, or seed files. You can delete them to slim down the project, or replace them with real photos.

---

## 2. How to Replace Sample Content BEFORE First Launch

When the production database is still empty, updating the source files is all you need:

1. **Add real images:** Place your real student/mentor photos inside `public/assets/` (for example, `public/assets/stories/oishi.jpg`). They are automatically served at `/assets/stories/oishi.jpg`.
2. **Update all 3 places so they stay in sync:**
   - [src/db/seed.ts](file:///Users/alif/code/EDUMIGRATION/EduMigration/src/db/seed.ts) (used when seeding PostgreSQL)
   - [server/seed.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/server/seed.js) (used when auto-seeding SQLite)
   - [js/page/data.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/js/page/data.js) (used as the instant client-side fallback before `/api/public/home` finishes loading)
3. **Replace `https://placehold.co/...` URLs** with your `/assets/...` paths.
4. **Deploy to a fresh/empty database:**
   - **SQLite:** Start the app; `server.ts` will auto-create and seed the database with your updated data.
   - **PostgreSQL:** Create the tables and run the seed script once.

---

## 3. How to Update Content AFTER the Database Already Has Data

Both [src/db/seed.ts](file:///Users/alif/code/EDUMIGRATION/EduMigration/src/db/seed.ts) and [server/seed.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/server/seed.js) use `onConflictDoNothing` / `INSERT OR IGNORE`. **Editing the seed files alone will NOT overwrite rows that already exist in a live database.**

Choose the method matching your database:

### If Using PostgreSQL (via cPanel phpPgAdmin / pgAdmin)
1. Update [js/page/data.js](file:///Users/alif/code/EDUMIGRATION/EduMigration/js/page/data.js) (and the seed files for future environments) and upload any new images to `public/assets/`.
2. Open **cPanel → phpPgAdmin**, select your database, open the **SQL** tab, and run `UPDATE` statements on the specific tables (`mentors`, `ielts_stories`, `visa_stories`, `student_reviews`, `courses`, `universities`). Example:
   ```sql
   UPDATE mentors
   SET name = 'Real Name', role = 'Lead IELTS Trainer', bio = 'Updated bio...'
   WHERE slug = 'ielts-lead';

   UPDATE ielts_stories
   SET img_url = '/assets/stories/oishi.jpg'
   WHERE name = 'Tasnim Tabassum Oishi';
   ```
   *(If you want to replace all rows in a content table cleanly, you can `DELETE FROM ielts_stories;` and re-run the seed script — **never** delete `users`, `enrollments`, `lesson_progress`, `assignment_submissions`, `mock_test_attempts`, or `appointments`.)*

### If Using SQLite (`sql.js`)
1. In cPanel **Setup Node.js App**, click **Stop App** so no writes happen while you edit.
2. In cPanel **File Manager**, download your `.sqlite` file from the `DB_PATH` location (outside `public_html`).
3. Open it on your computer with **DB Browser for SQLite** (free desktop app), edit rows in `mentors`, `ielts_stories`, `visa_stories`, `student_reviews`, etc., and save.
4. Upload the updated `.sqlite` file back to the same `DB_PATH` in File Manager (overwriting the old file), and also upload updated `js/page/data.js` / `public/assets/*` if changed.
5. In cPanel **Setup Node.js App**, click **Start App**.
