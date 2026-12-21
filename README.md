# EduMigration — Full-Stack Portal (Frontend + Express/SQLite Backend)

Connected backend for the **EduMigration** study abroad & IELTS portal (`index.html`), built strictly following the 4 architecture flowcharts:

1. **Home Page Access Flow** — Home, IELTS dropdown (6 courses), Visa, Mentors' Panel, Free Mock Test (login-gated start), Student Dashboard (login-gated), Sign Up / Login.
2. **Student Authentication & Dashboard Flow** — Login / Create Account / Forgot Password → Student Dashboard (`My Courses`, `Free Mock Tests`, `My Profile`, `Learning Progress`).
3. **Course Listing & Enrollment Flow** — IELTS Dropdown → Course Listing → Course Details (`Overview`, `Modules`, `Mentor Information`, `Course Benefits`) → Enroll / Access Course (login check) → Student Course Dashboard (`Lessons & Resources`, `Progress Tracking`, `Assignments`).
4. **Free Mock Test Flow** — Landing Page → Test Information → Start Free Mock Test (login check) → Instructions & Select Test Type (`Listening`, `Reading`, `Writing`) → Start Test → Submit Answers → Result & Score → Performance Analysis → Save Result to Student Dashboard.

## Quick Start

```bash
npm install
npm start
```

Open **http://localhost:3000**

- **Demo Student Account:** `student@edumigration.demo` / `EduDemo123!`
- **Database:** Auto-created and seeded on startup at `data/edumigration.sqlite` (SQLite via `sql.js`, zero native build tools required).
- **Environment variables:** Copy `.env.example` to `.env` to customize `PORT`, `JWT_SECRET`, `DB_PATH`, or `CORS_ORIGIN`.

## Project Structure

```
├── index.html                  # Existing Azure & Cobalt frontend + flow views
├── js/api-client.js            # API client & flow controller
├── server/
│   ├── index.js                # Express server (serves static frontend + /api/*)
│   ├── db.js                   # SQLite schema + disk persistence wrapper
│   ├── seed.js                 # Idempotent seed data (6 courses, 3 mock tests, stories, unis)
│   ├── middleware/auth.js      # JWT authentication middleware
│   └── routes/
│       ├── auth.js             # /api/auth (signup, login, me, profile, forgot-password)
│       ├── public.js           # /api/public (home, universities filter)
│       ├── courses.js          # /api/courses (list, detail, enroll, workspace, toggle, submit)
│       ├── mockTests.js        # /api/mock-tests (landing, start, submit, attempts)
│       ├── dashboard.js        # /api/dashboard (aggregate student dashboard)
│       └── appointments.js     # /api/appointments (head office booking + EDU ref code)
```

## Key REST API Endpoints

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `GET` | `/api/public/home` | Public | Countries, services, IELTS/Visa stories, mentors, reviews, universities |
| `GET` | `/api/public/universities` | Public | Filter universities (`country`, `degree`, `search`) |
| `POST` | `/api/auth/signup` | Public | Register a new student account |
| `POST` | `/api/auth/login` | Public | Login with email & password (returns JWT) |
| `GET` | `/api/auth/me` | Required | Current student profile |
| `PUT` | `/api/auth/profile` | Required | Update profile & target study goals |
| `POST` | `/api/auth/forgot-password` | Public | Log a password reset request with reference ID |
| `GET` | `/api/courses` | Optional | List all 6 courses with enrollment/progress status |
| `GET` | `/api/courses/:slug` | Optional | Full details (overview, modules, mentor, benefits) |
| `POST` | `/api/courses/:slug/enroll` | Required | Enroll student in course |
| `GET` | `/api/courses/:slug/workspace` | Required | Lessons, resources, progress & assignments |
| `POST` | `/api/courses/:slug/lessons/:lessonId/toggle` | Required | Mark lesson complete/incomplete |
| `POST` | `/api/courses/:slug/assignments/:assignmentId/submit` | Required | Save assignment submission |
| `GET` | `/api/mock-tests` | Optional | Mock test landing info & attempt stats |
| `GET` | `/api/mock-tests/:type/start` | Required | Start Listening, Reading, or Writing test (no answers leaked) |
| `POST` | `/api/mock-tests/:type/submit` | Required | Auto-score, generate performance analysis & save to dashboard |
| `GET` | `/api/mock-tests/attempts` | Required | List saved mock test attempts |
| `GET` | `/api/dashboard` | Required | Aggregated dashboard (courses, mock tests, profile, progress) |
| `POST` | `/api/appointments` | Optional | Save appointment booking & generate `EDU-XXXXXX` ref code |
