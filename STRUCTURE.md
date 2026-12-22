# Where things are

`index.html` is the skeleton. `server.ts` puts the files below back into it, so the browser gets one page.
Always run with `npm run dev`; opening `index.html` directly will not work.

| File | What is in it |
|---|---|
| `js/page/data.js` | Sample data: stories, mentors, universities |
| `js/page/flags-marquee.js` | flags marquee |
| `js/page/ielts-visa-slider.js` | ielts visa slider |
| `js/page/language-switch.js` | language switch |
| `js/page/mentors-unis-reviews.js` | mentors unis reviews |
| `js/page/navigation-menu.js` | navigation menu |
| `js/page/popups-auth.js` | popups auth |
| `js/page/startup.js` | startup |
| `js/page/state.js` | state |
| `js/page/translations-en-bn.js` | English and Bangla text |
| `js/page/university-directory.js` | university directory |
| `js/page/video-player.js` | video player |
| `views/footer.html` | Footer |
| `views/header.html` | Top navbar, mobile menu |
| `views/home/appointment.html` | appointment |
| `views/home/hero.html` | hero |
| `views/home/ielts-stories.html` | ielts stories |
| `views/home/marquee.html` | marquee |
| `views/home/mentors.html` | mentors |
| `views/home/process.html` | process |
| `views/home/statement.html` | statement |
| `views/home/student-reviews.html` | student reviews |
| `views/home/universities.html` | universities |
| `views/home/visa-stories.html` | visa stories |
| `views/modals/appointment-confirm.html` | appointment confirm |
| `views/modals/auth.html` | auth |
| `views/modals/explore-options.html` | explore options |
| `views/modals/student-dashboard.html` | student dashboard |
| `views/modals/video.html` | video |
| `views/pages/course-detail.html` | course detail |
| `views/pages/course-workspace.html` | course workspace |
| `views/pages/courses.html` | courses |
| `views/pages/dashboard.html` | dashboard |
| `views/pages/mock-test.html` | mock test |
| `views/pages/universities.html` | universities |
| `css/main.css` | Custom styles |
| `js/api-client.js` | Login, signup, courses, dashboard, mock test, appointment (server calls) |
| `js/firebase-auth.js` | Google sign-in |

Note: `js/api-client.js` replaces some functions from `js/page/` (for example `navigateTo`, `openAuthModal`).
If an edit in `js/page/` has no effect, check `js/api-client.js`.
