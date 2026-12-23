# Project Structure

The frontend previously lived inside a single monolithic `index.html`. It is now organized into modular stylesheets, scripts, and HTML view partials that `server.ts` assembles on request.

```text
.
├── index.html                        # Slim HTML shell with @include directives
├── css/
│   └── main.css                      # Extracted custom styles & keyframe animations
├── js/
│   ├── include-loader.js             # Client fallback loader for static hosts (no-op with server.ts)
│   ├── tailwind-config.js            # Tailwind CDN theme configuration
│   ├── data.js                       # Static fallback dataset (EDU_DATA)
│   ├── i18n.js                       # English & Bangla translations (I18N)
│   ├── app.js                        # UI state, navigation, carousels & render helpers
│   ├── firebase-auth.js              # Firebase Google Sign-In module
│   └── api-client.js                 # Backend API client, courses, mock tests & dashboard
├── views/
│   ├── partials/
│   │   ├── navbar.html               # Sticky header, desktop nav & mobile drawer
│   │   └── footer.html               # Site footer & copyright bar
│   ├── sections/                     # Home page (#home-view) sections
│   │   ├── hero.html                 # Hero banner & Quick Access card
│   │   ├── marquee.html              # Countries & Services dual-row marquee
│   │   ├── ielts-stories.html        # IELTS Success Stories 3D coverflow
│   │   ├── visa-stories.html         # Visa Success Stories 3D coverflow
│   │   ├── mentors.html              # Mentors' Panel grid
│   │   ├── partner-unis.html         # Featured partner universities preview
│   │   ├── process.html              # 3-step study abroad process
│   │   ├── appointment.html          # Consultation & head office booking form
│   │   ├── student-reviews.html      # Student video reviews grid
│   │   └── statement.html            # Closing statement banner
│   ├── pages/                        # SPA views toggled by navigateTo()
│   │   ├── universities.html         # #universities-view directory
│   │   ├── courses.html              # #courses-view catalog
│   │   ├── course-detail.html        # #course-detail-view
│   │   ├── course-workspace.html     # #course-workspace-view
│   │   ├── mock-test.html            # #mock-test-view
│   │   └── dashboard.html            # #dashboard-view
│   └── modals/                       # Overlay dialogs
│       ├── quick-hub-modal.html      # Explore options popup
│       ├── student-dashboard-modal.html # Quick English A–Z dashboard modal
│       ├── auth-modal.html           # Sign Up / Login / Google Sign-In modal
│       ├── video-modal.html          # YouTube 16:9 & Shorts video modal
│       └── confirm-modal.html        # Appointment confirmation dialog
├── public/assets/                    # Static assets
├── server.ts                         # Express entry point (serves API, /css, /js & assembled HTML)
├── src/                              # Active PostgreSQL (Cloud SQL + Drizzle ORM) backend
│   ├── db/                           # Schema, connection pool, user queries & seed script
│   ├── lib/                          # Firebase Admin initialization
│   ├── middleware/                   # Auth verification middleware
│   └── routes/                       # API route modules
└── server/                           # Legacy SQLite backend files (retained unused)
```

## How HTML Assembly Works

- `index.html` includes each partial with `<!-- @include views/.../file.html -->`.
- On Node hosting (`server.ts`), includes are expanded server-side before returning HTML (restricting paths strictly inside `views/`) with zero extra roundtrips.
- On static hosts (such as Render Static Site), `js/include-loader.js` detects unexpanded `<!-- @include ... -->` comments, fetches the partials from `/views/...`, injects them into the DOM, and then runs `app.js` and `api-client.js` via `window.__onViewsReady`.
