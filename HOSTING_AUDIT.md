# EduMigration — Hosting & Architecture Audit

**Audited Branch:** `ALIF` (tracking `authoi/ALIF`, commit `b11b6a4`)  
**Default Branch:** `main` (`origin/main` / `authoi/main` / `myrepo/main` — differs from `ALIF`: 6 commits behind, 10 commits ahead)

---

## 1. Folder / File Tree

*(Excludes `node_modules/` and `.git/`; there is no compiled build output folder.)*

- `.env` — Local environment variable file (gitignored; defines PostgreSQL and JWT variable names)
- `.env.example` — Template listing supported environment variable names
- `.gitignore` — Ignores `node_modules/`, `.env`, `data/*.sqlite`, `data/.jwt-secret`, `*.log`, `.DS_Store`
- `bun.lock` — Bun lockfile
- `package-lock.json` — npm lockfile
- `package.json` — Root Node/TypeScript project manifest, scripts, and dependencies
- `tsconfig.json` — TypeScript config (`noEmit: true`, includes `server.ts` and `src/**/*.ts`)
- `firebase-applet-config.json` — Public Firebase client web configuration (project ID, web API key, OAuth client ID, auth domain)
- `server.ts` — Main Express server entry point (API mounting, `sql.js` fallback, Firebase-to-local bridge, static files, HTML include assembler)
- `index.html` — Skeleton HTML page with `<!-- include: ... -->` and `/* include: ... */` markers
- `css/main.css` — Custom CSS styles
- `js/api-client.js` — Frontend API client, SPA router, auth/course/mock-test/dashboard/appointment controller
- `js/firebase-auth.js` — Client-side Firebase Google Sign-In module (loads Firebase SDK v11.6.1 from `gstatic.com`)
- `js/page/data.js` — Static fallback/sample data (countries, services, stories, mentors, reviews, universities)
- `js/page/flags-marquee.js` — Country flags marquee renderer (`flagcdn.com`)
- `js/page/ielts-visa-slider.js` — IELTS & Visa success stories sliders
- `js/page/language-switch.js` — EN/BN language switcher
- `js/page/mentors-unis-reviews.js` — Mentors, universities, and student reviews renderers
- `js/page/navigation-menu.js` — Navbar, mobile drawer, and view navigation
- `js/page/popups-auth.js` — Modals and auth UI helpers
- `js/page/startup.js` — Initial DOM boot logic
- `js/page/state.js` — Shared frontend page state
- `js/page/translations-en-bn.js` — English and Bangla translation dictionary
- `js/page/university-directory.js` — University filterable directory UI
- `js/page/video-player.js` — YouTube `youtube-nocookie.com` modal player
- `views/header.html` — Top navigation bar and mobile menu
- `views/footer.html` — Footer with social/email links (`facebook.com/edumigrationbd`, `@org.edumigration`, `contact.edumigration@gmail.com`)
- `views/home/*.html` — 10 home page sections (`hero`, `marquee`, `ielts-stories`, `visa-stories`, `mentors`, `universities`, `process`, `appointment`, `student-reviews`, `statement`)
- `views/pages/*.html` — 6 SPA sub-views (`universities`, `courses`, `course-detail`, `course-workspace`, `mock-test`, `dashboard`)
- `views/modals/*.html` — 5 modals (`explore-options`, `student-dashboard`, `auth`, `video`, `appointment-confirm`)
- `public/assets/aistudio/*.png` — 20 PNG images (1.3 MB total; currently unreferenced in code)
- `src/db/index.ts` — PostgreSQL `pg` connection pool + Drizzle ORM instance (with no-op proxy fallback if unconfigured)
- `src/db/schema.ts` — Drizzle PostgreSQL schema (16 tables)
- `src/db/drizzle.config.ts` — Drizzle Kit configuration (`postgresql`, `ssl: false`)
- `src/db/seed.ts` — PostgreSQL seed script (`npm run seed`)
- `src/db/users.ts` — User lookup and Firebase user upsert helpers
- `src/lib/firebase-admin.ts` — Firebase Admin SDK initialization (`verifyIdToken`)
- `src/middleware/auth.ts` — Auth middleware verifying Firebase ID tokens or local JWTs
- `src/routes/*.ts` — 6 TypeScript Express routers (`auth`, `public`, `courses`, `mockTests`, `dashboard`, `appointments`)
- `server/package.json` — CommonJS marker (`{"type": "commonjs"}`) for the `server/` fallback directory
- `server/index.js` — Legacy/standalone CommonJS Express server
- `server/db.js` — `sql.js` (SQLite in-memory + disk persistence) fallback database engine
- `server/seed.js` — Idempotent SQLite seed script (auto-runs when `server.ts` falls back to `sql.js`)
- `server/middleware/auth.js` — CommonJS JWT middleware (writes `.jwt-secret` to `data/.jwt-secret` if `JWT_SECRET` is unset)
- `server/routes/*.js` — 6 CommonJS Express routers mirroring `src/routes/*.ts` (without `/api/auth/config` and `/api/auth/firebase`)
- `README.md` — Project overview and legacy SQLite quickstart
- `STRUCTURE.md` — Frontend/include file map

---

## 2. Tech Stack

- **Languages:** TypeScript (executed via `tsx` `^4.23.16`, `typescript` `^7.1.2`), JavaScript (ES Modules in `server.ts`/`src/` and `js/`, CommonJS in `server/`), HTML5, CSS3
- **Backend Framework:** Express `^4.21.2` (`package.json`)
- **Database / ORM:**
  - Primary: PostgreSQL (`pg` `^8.23.1`, `drizzle-orm` `^0.45.4`, `drizzle-kit` `^0.31.11`)
  - Fallback: SQLite via `sql.js` `^1.12.0` (`server/db.js`)
- **Authentication & Security:** `firebase-admin` `^14.7.0`, `firebase` `^13.5.1` (browser loads `11.6.1` from CDN), `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, `cors` `^2.8.5`
- **Frontend:** Vanilla HTML/JS + Tailwind CSS (via Play CDN `https://cdn.tailwindcss.com` in `index.html`)
- **Runtime & Package Manager:** Node.js `>=18.0.0` (`package.json`; local environment has Node `v24.16.0`, npm `11.13.0`). Both `package-lock.json` (npm) and `bun.lock` (Bun) are present.

---

## 3. Type of Site

**Needs a running Node.js server.** It is **not** a static-only site because:
1. `server.ts` dynamically assembles `index.html` on every request by replacing `<!-- include: ... -->` and `/* include: ... */` directives with files from `views/` and `js/page/` (`STRUCTURE.md` explicitly notes: *"opening `index.html` directly will not work"*).
2. It exposes a full REST API (`/api/*`) for authentication, course enrollment, lesson progress, assignment submissions, mock test scoring, dashboard aggregation, and appointment booking.
3. Without `SQL_HOST` and `SQL_DB_NAME`, it runs an in-process `sql.js` database (`server/db.js`) and persists it to disk.

---

## 4. Exact Install, Build & Start Commands, Output Folder & Port Handling

From `package.json` and `server.ts`:
- **Install:** `npm install` (or `npm ci`; `bun install` also has a lockfile `bun.lock`)
- **Build:** `npm run build` → `tsc --noEmit && node --check js/api-client.js`
  - **Output folder:** **NONE** (`tsconfig.json` sets `"noEmit": true`; there is no `dist/` or `build/` directory). TypeScript is transpiled at runtime by `tsx`.
- **Start:** `npm start` → `tsx server.ts` (same as `npm run dev`)
- **Database Seed (PostgreSQL):** `npm run seed` → `tsx src/db/seed.ts`
- **Port Handling:** `server.ts` line 15 reads `Number(process.env['PORT'] || 3000)` and binds to `0.0.0.0` (`app.listen(PORT, '0.0.0.0', ...)`), which satisfies Render and standard PaaS port binding requirements.

---

## 5. Backend: Every Route / API Endpoint

Defined in `server.ts`, `src/routes/*.ts`, and (for fallback mode) `server/routes/*.js`:

| Method | Endpoint | Auth | Source |
|---|---|---|---|
| `GET` | `/` and `/index.html` | Public | `server.ts` (renders assembled `index.html`) |
| `GET` | `/*` (non-`/api` GET) | Public | `server.ts` (SPA fallback serving assembled `index.html`) |
| `GET` | `/api/health` | Public | `server.ts` |
| `GET` | `/api/auth/config` | Public | `src/routes/auth.ts` / `server.ts` |
| `POST` | `/api/auth/firebase` | Required (Firebase ID token) | `src/routes/auth.ts` / `server.ts` |
| `POST` | `/api/auth/signup` | Public | `src/routes/auth.ts`, `server/routes/auth.js` |
| `POST` | `/api/auth/login` | Public | `src/routes/auth.ts`, `server/routes/auth.js` |
| `GET` | `/api/auth/me` | Required | `src/routes/auth.ts`, `server/routes/auth.js` |
| `PUT` | `/api/auth/profile` | Required | `src/routes/auth.ts`, `server/routes/auth.js` |
| `POST` | `/api/auth/forgot-password` | Public | `src/routes/auth.ts`, `server/routes/auth.js` |
| `GET` | `/api/public/home` | Public | `src/routes/public.ts`, `server/routes/public.js` |
| `GET` | `/api/public/universities` | Public | `src/routes/public.ts`, `server/routes/public.js` |
| `GET` | `/api/courses` | Optional | `src/routes/courses.ts`, `server/routes/courses.js` |
| `GET` | `/api/courses/:slug` | Optional | `src/routes/courses.ts`, `server/routes/courses.js` |
| `POST` | `/api/courses/:slug/enroll` | Required | `src/routes/courses.ts`, `server/routes/courses.js` |
| `GET` | `/api/courses/:slug/workspace` | Required (enrolled) | `src/routes/courses.ts`, `server/routes/courses.js` |
| `POST` | `/api/courses/:slug/lessons/:lessonId/toggle` | Required (enrolled) | `src/routes/courses.ts`, `server/routes/courses.js` |
| `POST` | `/api/courses/:slug/assignments/:assignmentId/submit` | Required (enrolled) | `src/routes/courses.ts`, `server/routes/courses.js` |
| `GET` | `/api/mock-tests` | Optional | `src/routes/mockTests.ts`, `server/routes/mockTests.js` |
| `GET` | `/api/mock-tests/attempts` | Required | `src/routes/mockTests.ts`, `server/routes/mockTests.js` |
| `GET` | `/api/mock-tests/attempts/:id` | Required | `src/routes/mockTests.ts`, `server/routes/mockTests.js` |
| `GET` | `/api/mock-tests/:type/start` | Required | `src/routes/mockTests.ts`, `server/routes/mockTests.js` |
| `POST` | `/api/mock-tests/:type/submit` | Required | `src/routes/mockTests.ts`, `server/routes/mockTests.js` |
| `GET` | `/api/dashboard` | Required | `src/routes/dashboard.ts`, `server/routes/dashboard.js` |
| `POST` | `/api/appointments` | Optional | `src/routes/appointments.ts`, `server/routes/appointments.js` |
| `GET` | `/api/appointments/mine` | Required | `src/routes/appointments.ts`, `server/routes/appointments.js` |

*(Static routes: `/js`, `/css`, `/assets` served from `js/`, `css/`, `public/assets/` in `server.ts`.)*

---

## 6. Database

- **Type:** Dual-mode:
  1. **PostgreSQL** (`src/db/index.ts`, `src/db/schema.ts`) — active when **both** `SQL_HOST` and `SQL_DB_NAME` env vars are set.
  2. **SQLite (`sql.js`)** (`server/db.js`) — automatic fallback when `SQL_HOST` or `SQL_DB_NAME` is not set.
- **Where it is hosted:** **UNKNOWN from code.** Local `.env` sets `SQL_HOST=localhost` and `SQL_DB_NAME=edumigration`. Production database hosting (Render Postgres vs. Cloud SQL vs. SQLite fallback) depends on Render's environment variables.
- **Schema (`src/db/schema.ts` & `server/db.js`):** 16 tables:
  `users`, `password_resets`, `mentors`, `courses`, `course_modules`, `course_lessons`, `course_assignments`, `enrollments`, `lesson_progress`, `assignment_submissions`, `countries`, `services`, `ielts_stories`, `visa_stories`, `student_reviews`, `universities`, `mock_tests`, `mock_test_questions`, `mock_test_attempts`, `appointments`. *(Count: 20 tables total in `src/db/schema.ts`.)*
- **How it connects:**
  - PostgreSQL: `pg.Pool` (`max: 10`, `connectionTimeoutMillis: 15000`) using `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`. Note: **no `ssl` option is configured** in `src/db/index.ts`, and `src/db/drizzle.config.ts` explicitly sets `ssl: false`.
  - SQLite fallback: Loads/creates `DB_PATH` (default `data/edumigration.sqlite`) in memory via `sql.js` and auto-runs `server/seed.js`.

---

## 7. File Storage

- **User file uploads:** **NOT FOUND** (`multer`, upload endpoints, and cloud storage uploads are absent; assignment submissions accept text and an optional URL `resource_link`).
- **Local disk writes:** **YES, in fallback SQLite mode:**
  - `server/db.js` (lines 18–26) writes the entire SQLite database to `DB_PATH` (default `data/edumigration.sqlite`) via `fs.writeFileSync` + `fs.renameSync` on every write query.
  - `server/middleware/auth.js` (lines 11–23) writes a generated JWT secret to `data/.jwt-secret` if `JWT_SECRET` is missing or shorter than 16 characters.

---

## 8. Forms and Email

- **Email sending:** **NOT FOUND.** No email library (`nodemailer`, SendGrid, Resend, Postmark, etc.) is installed or used.
- **Forms in the app:**
  1. **Appointment Booking (`#assessment-form` in `views/home/appointment.html`):** Submits via `POST /api/appointments`, saves to DB, generates an `EDU-XXXXXX` reference code, and opens a confirmation modal with a `https://wa.me/8801755040404?text=...` WhatsApp link. **Works** (no email sent; relies on DB + WhatsApp redirect).
  2. **Student Login / Sign Up (`#auth-form` in `views/modals/auth.html`):** Submits via `POST /api/auth/login` or `POST /api/auth/signup`. **Works** (assuming DB is connected).
  3. **Forgot Password (`#auth-forgot-box` in `views/modals/auth.html`):** Submits via `POST /api/auth/forgot-password`, inserts a row into `password_resets` with an `RST-XXXXXX` code, and gives a WhatsApp link to Admin. **Partially works** — does **not** send an automated reset email or allow self-service password reset; an admin must manually handle it.
  4. **Course Assignment Submission (`js/api-client.js` line 914):** Submits via `POST /api/courses/:slug/assignments/:assignmentId/submit` and saves text/link to `assignment_submissions`. **Works**.
  5. **Mock Test Submission (`#active-mock-form` in `js/api-client.js` line 1269):** Submits via `POST /api/mock-tests/:type/submit`, auto-scores objective questions or evaluates writing essays server-side, and saves to `mock_test_attempts`. **Works**.
  6. **Student Profile Update (`js/api-client.js` line 1799):** Submits via `PUT /api/auth/profile`. **Works**.

---

## 9. Login and Admin Panel

- **Student Login:** **EXISTS.** Two methods:
  1. **Email & Password:** `bcryptjs` password hashing + JWT (`jsonwebtoken`, `7d` default expiry), stored in `localStorage` (`edumigration_token` in `js/api-client.js`).
  2. **Google Sign-In:** Firebase Auth (`signInWithPopup`) on the client (`js/firebase-auth.js`), verified on the backend via `adminAuth.verifyIdToken(token)` (`src/middleware/auth.ts` and `server.ts`).
- **Admin Panel:** **NOT FOUND.** Although `users.role` exists (defaulting to `'student'`), there are no admin routes, no admin UI, and no role-based access control checks anywhere in `src/routes/` or `server/routes/`.

---

## 10. External Services

- **Firebase Auth:** Project `learned-airship-v6shk` (`firebase-applet-config.json`), browser SDK loaded from `https://www.gstatic.com/firebasejs/11.6.1/firebase-*.js` (`js/firebase-auth.js`), server verification via `firebase-admin`.
- **CDNs & Media:**
  - Tailwind CSS Play CDN: `https://cdn.tailwindcss.com` (`index.html`)
  - Google Fonts: `fonts.googleapis.com` / `fonts.gstatic.com` (`index.html`)
  - Country flags: `https://flagcdn.com/w40/{iso}.png` (`js/page/flags-marquee.js`)
  - Placeholder images: `https://placehold.co/...` (`js/page/data.js`, `src/db/seed.ts`, `server/seed.js`)
  - YouTube embeds: `https://www.youtube-nocookie.com/embed/...` (`js/page/video-player.js`)
- **WhatsApp:** `https://wa.me/8801755040404` links (`views/home/appointment.html`, `views/modals/appointment-confirm.html`, `src/routes/auth.ts`, `src/routes/appointments.ts`).
- **Supabase / Payments / Analytics:** **NOT FOUND.**

---

## 11. Environment Variable Names Used

| Variable Name | Used In |
|---|---|
| `PORT` | `server.ts`, `server/index.js` |
| `CORS_ORIGIN` | `server.ts`, `server/index.js` |
| `SQL_HOST` | `server.ts`, `src/db/index.ts`, `src/db/drizzle.config.ts` |
| `SQL_USER` | `src/db/index.ts` |
| `SQL_PASSWORD` | `src/db/index.ts` |
| `SQL_DB_NAME` | `server.ts`, `src/db/index.ts`, `src/db/drizzle.config.ts` |
| `SQL_ADMIN_USER` | `src/db/drizzle.config.ts` |
| `SQL_ADMIN_PASSWORD` | `src/db/drizzle.config.ts` |
| `JWT_SECRET` | `src/middleware/auth.ts`, `server/middleware/auth.js` |
| `JWT_EXPIRES_IN` | `src/middleware/auth.ts`, `server/middleware/auth.js` |
| `DB_PATH` | `server/db.js` (SQLite fallback path) |
| `SEED_DEMO` | `server/seed.js` (must be `'true'` to seed demo user in SQLite mode) |

*(Local `.env` contains values for: `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`, `JWT_SECRET`.)*

---

## 12. Deployment Config

- `render.yaml`: **NOT FOUND**
- `Dockerfile` / `docker-compose.yml`: **NOT FOUND**
- `.github/workflows/`: **NOT FOUND**
- `vercel.json` / `netlify.toml` / `_redirects` / `.htaccess`: **NOT FOUND**

---

## 13. Domain, URLs & CORS

- **Hardcoded custom domain:** **NOT FOUND** in code.
- **`onrender.com` URLs:** **NOT FOUND** in code.
- **`localhost` references:** `SQL_HOST=localhost` in `.env`, `http://localhost:${PORT}` log message in `server/index.js`, and `http://localhost:3000` in `README.md`. Frontend uses relative `/api` (`js/api-client.js`).
- **CORS settings:** `server.ts` (lines 19–25) and `server/index.js` (lines 19–25) default `CORS_ORIGIN` to `'*'`, which passes `origin: true` (reflects any request origin) with `credentials: true`.

---

## 14. Size

- **Total workspace size:** `397 MB` (`node_modules/` is `392 MB`; `.git/` is `2.4 MB`; source/assets without `node_modules` and `.git` is ~`2.6 MB`).
- **Largest non-`node_modules` files:**
  1. `public/assets/aistudio/image_1ac32106.png` (`264 KB`)
  2. `package-lock.json` (`204 KB`)
  3. `public/assets/aistudio/image_f45644da.png` (`172 KB`)
  4. `public/assets/aistudio/image_0b235992.png` (`132 KB`)
  5. `js/api-client.js` (`116 KB`)
  6. `bun.lock` (`100 KB`)
- **Total size of images and videos:** `1.3 MB` total (20 PNGs in `public/assets/aistudio/`). **0** local video files (videos are YouTube links).

---

## 15. Problems & Migration Risks

1. **Ephemeral SQLite data loss on PaaS hosts:** If `SQL_HOST` and `SQL_DB_NAME` are not configured on the host, `server.ts` silently falls back to `sql.js` (`data/edumigration.sqlite`). On Render or similar hosts without a persistent disk, all users, enrollments, mock test attempts, and appointments are wiped on every deploy or restart.
2. **PostgreSQL SSL mismatch (`src/db/index.ts` & `src/db/drizzle.config.ts`):** `pg.Pool` has no `ssl` configuration and `drizzle.config.ts` sets `ssl: false`. Many managed PostgreSQL providers (Render external Postgres, Neon, Supabase, RDS) require `ssl: { rejectUnauthorized: false }` or `sslmode=require` and will reject unencrypted connections.
3. **In-memory JWT secret regeneration (`src/middleware/auth.ts`):** If `JWT_SECRET` is missing or under 16 characters in PostgreSQL mode, a random secret is generated in memory on boot — invalidating all user sessions on every restart or across multiple instances.
4. **Firebase Authorized Domains:** Moving to a new domain or subdomain will break Google Sign-In (`signInWithPopup`) unless the new domain is added to **Firebase Console → Authentication → Settings → Authorized domains** for project `learned-airship-v6shk`.
5. **Unsecured CORS default:** `CORS_ORIGIN` defaults to `*` with `credentials: true` (`server.ts` line 22). Set `CORS_ORIGIN` to the exact production domain(s) in production.
6. **Demo account still seeded in PostgreSQL & exposed in frontend JS:** `src/db/seed.ts` (lines 804–829) still unconditionally creates `student@edumigration.demo` / `EduDemo123!` (unlike `server/seed.js` which gates it behind `SEED_DEMO === 'true'`), and `window.fillDemoCredentials` remains in `js/api-client.js` (lines 421–427).
7. **Tailwind Play CDN in production:** `index.html` loads `https://cdn.tailwindcss.com` at runtime rather than a compiled CSS bundle, which adds external latency and triggers a browser console warning in production.
8. **Placeholder images & unused assets:** Success stories still use `placehold.co` URLs (`src/db/seed.ts`, `js/page/data.js`), while 20 PNGs in `public/assets/aistudio/` (1.3 MB) are unused.
9. **Dual backend codebases:** Both TypeScript (`server.ts` + `src/`) and legacy CommonJS (`server/`), plus both `package-lock.json` and `bun.lock`, exist in the repo. Also, `server.ts` does not auto-run `src/db/seed.ts` in PostgreSQL mode (you must run `npm run seed` manually on a fresh Postgres DB).

---

## 16. Feature Checklist

| Feature | Status | Notes |
|---|---|---|
| Home page, sliders, EN/BN language toggle | **DONE** | Server-assembled HTML + `js/page/*` |
| University directory & filtering | **DONE** | `/api/public/universities` |
| Email/password signup & login | **DONE** | `bcryptjs` + JWT |
| Google Sign-In (Firebase) | **DONE** | Client popup + `firebase-admin` token verification |
| Course catalog, details, enroll, workspace | **DONE** | `/api/courses/*` |
| Lesson completion & assignment submission | **DONE** | Text + URL link only (no file upload) |
| Free IELTS Mock Tests (Listening, Reading, Writing) | **DONE** | Objective auto-grading + Writing rubric analyzer |
| Student Dashboard & profile editing | **DONE** | `/api/dashboard`, `/api/auth/profile` |
| Appointment booking + WhatsApp handoff | **DONE** | Generates `EDU-XXXXXX` ref code |
| Forgot password | **PARTIAL** | Logs request to DB + WhatsApp link; no automated email |
| Admin panel / mentor grading UI | **MISSING** | No admin routes or UI exist |
| Automated emails / notifications | **MISSING** | No email provider configured |
| Online payment gateway | **MISSING** | Fees displayed (`fee_bdt`), no checkout |

---

## 17. Hosting Requirements Summary

At minimum, any new host must support:
- **Node.js `>= 18`** (long-running process, not static-only or serverless functions without adaptation)
- **Command execution:** `npm install`, optional `npm run build`, and `npm start` (`tsx server.ts`) binding to `process.env.PORT` on `0.0.0.0`
- **PostgreSQL database** (recommended) **OR** a persistent writable disk volume for `data/edumigration.sqlite`
- **Outbound HTTPS** from the server (for `firebase-admin` to fetch Google's public keys for token verification)
- **Environment variable configuration** (`PORT`, `JWT_SECRET`, `CORS_ORIGIN`, `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`)

---

## Simple English Summary & What to Check in Render / Cloudflare

**In simple English:**  
EduMigration is a full-stack Node.js + Express web app (not a static website). It can run on almost any Node.js host (like Render, Railway, Fly.io, DigitalOcean App Platform, or a VPS), as long as you give it a **PostgreSQL database** (or persistent disk) and set your environment variables (`JWT_SECRET`, `SQL_*`, `CORS_ORIGIN`). Moving hosts is straightforward because there are no hardcoded domains or `onrender.com` URLs in the code, and no user-uploaded files on disk.

**What could not be determined from code (please check in Render & Cloudflare):**
1. **Render — Deployed Branch:** Check whether Render is deploying `main` or `ALIF` (they differ).
2. **Render — Environment Variables:** Check if `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, and `JWT_SECRET` are set, or if the live site is currently running on the ephemeral `sql.js` fallback.
3. **Render — Database & Disk:** Check if a Render PostgreSQL instance (or external DB like Google Cloud SQL) is attached, or if a Persistent Disk is mounted at `data/`.
4. **Render — Build & Start Commands:** Verify what build/start commands and Node version are configured in the Render service settings.
5. **Cloudflare — DNS & SSL/TLS:** Check which DNS records (`A` / `CNAME`) point your custom domain to Render, whether Cloudflare Proxy (orange cloud) is enabled, and what SSL mode is set (should be **Full (strict)**).
6. **Firebase Console:** Verify your custom domain is listed under **Authentication → Settings → Authorized domains** in Firebase project `learned-airship-v6shk`.
