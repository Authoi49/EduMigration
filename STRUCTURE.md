# EduMigration Project Structure

## File Purpose Summary

### Root Files
- **index.html** - Skeleton: head with Tailwind config, body with view placeholders, script tags in defined order
- **server.ts** - Assembles views, serves /css, /js, /assets as static, returns complete page for /, /index.html, and SPA fallback
- **STRUCTURE.md** - This file

### CSS (css/)
- **main.css** - All custom styles extracted from index.html style block

### Views (views/)
- **layout removed** - No layout.html. Header and footer in their own files.

#### views/header.html
- Sticky navbar with brand, navigation pills, language switch (EN/BN), auth buttons, mobile drawer

#### views/footer.html
- Footer with 4 columns: Brand, Pages (1-6), Quick Actions (1-5), Connect With Us

#### views/home/ - Home page sections
- **index.html** - #home-view wrapper
- **hero.html** - Hero section with badge, headline, CTAs, key figures
- **marquee.html** - Dual-row Countries & Services ticker
- **ielts-stories.html** - #ielts-success IELTS Success Stories carousel
- **visa-stories.html** - #success Visa Success Stories carousel
- **mentors.html** - #mentors Mentors' Panel grid
- **universities.html** - #popular-unis Featured Universities grid
- **process.html** - #process 3-Step Process
- **appointment.html** - #apply Head Office Form

#### Other Views
- **universities-view.html** - #universities-view University Directory
- **courses-view.html** - #courses-view Course Listing
- **course-detail-view.html** - #course-detail-view Course Details mount
- **course-workspace-view.html** - #course-workspace-view Student Workspace mount
- **mock-test-view.html** - #mock-test-view Free Mock Test mount
- **dashboard-view.html** - #dashboard-view Student Dashboard mount

#### views/modals/ - Modal dialogs
- **quick-hub.html** - #quick-hub-modal Explore Options
- **student-dashboard.html** - #student-dashboard-modal Student Dashboard overlay
- **auth.html** - #auth-modal Sign Up / Login / Forgot Password
- **video.html** - #video-modal YouTube/Shorts Player
- **confirm.html** - #confirm-modal Appointment Confirmation

### JS (js/)
- **api-client.js** - Core API client (apiRequest, auth tokens, showToast) + 4 duplicate function overrides
- **i18n.js** - I18N object (en, bn) + window.setLanguage()
- **data.js** - EDU_DATA structure + window.renderFlagIcon + window.renderMarquee
- **home.js** - Home render functions (renderCoverflow, window.renderIelts, window.renderVisa, window.renderMentors, window.renderFeaturedUnis, window.renderReviews)
- **universities.js** - window.renderDirectory(), country/degree filter logic
- **courses.js** - openCoursesPage(), renderCoursesGrid(), openCourseDetail(), enrollOrAccessCourse()
- **course-workspace.js** - openCourseWorkspace(), switchWorkspaceTab(), renderCourseWorkspace(), window.toggleLessonCompletion, window.submitCourseAssignment
- **mock-test.js** - openMockTestPage(), renderMockLanding/Instructions/Test/Result, timer, window.submitActiveMockTest
- **dashboard.js** - openStudentDashboard(), switchDashboardTab(), renderDashboard tabs
- **auth.js** - openAuthModal, closeAuthModal, switchAuthTab, form submission, Google sign-in
- **appointments.js** - Appointment form submission handler
- **inline-script.js** - Extracted inline script from index.html (remaining window.* functions)

### Global Function Rules
- 6 functions (navigateTo, openAuthModal, closeAuthModal, switchAuthTab, openStudentDashboard, triggerForgetPass) defined in both inline script and api-client.js
- Behavior: api-client.js versions run today (loaded after inline script). One definition kept each.
- inline-script.js contains: openStudentDashboard, triggerForgetPass, DOMContentLoaded initialization, popElem, setLanguage, navigateTo, toggleMobileMenu, mobileNav, jumpWithDegreeFilter, selectCourseForApply, openOnlineClassPopup, closeOnlineClassPopup, closeStudentDashboard, closeAuthModal, triggerForgetPass, parseYouTubeUrl, openVideoModal, closeVideoModal, renderFlagIcon, renderMarquee, renderIelts, renderVisa, renderMentors, renderFeaturedUnis, renderReviews, renderDirectory

### Script Load Order (in index.html)
1. script type=module src=/js/firebase-auth.js
2. script src=/js/api-client.js (overrides 4 duplicate window.* functions)
3. script src=/js/i18n.js (I18N object + setLanguage)
4. script src=/js/data.js (EDU_DATA + renderFlagIcon + renderMarquee)
5. script src=/js/home.js (home render functions including renderCoverflow, renderIelts, renderVisa, etc.)
6. script src=/js/universities.js (renderDirectory)
7. script src=/js/courses.js (courses listing/detail/enroll)
8. script src=/js/course-workspace.js (workspace/lessons/assignments)
9. script src=/js/mock-test.js (mock test flow)
10. script src=/js/dashboard.js (student dashboard tabs)
11. script src=/js/auth.js (auth modal + forgot password + Google)
12. script src=/js/appointments.js (appointment form)
13. script src=/js/inline-script.js (remaining inline script functions)
14. script src=/js/app.js (main orchestrator)

### Routes
- GET / - Returns assembled complete HTML page
- GET /index.html - Returns assembled complete HTML page
- GET /* (SPA fallback) - Returns assembled complete HTML page

### Language Switching
- window.setLanguage('en') or window.setLanguage('bn') toggles between English and Bengali
- All data-i18n and data-i18n-html attributes are updated
- .lang-opt.is-active class toggles on the selected language button
