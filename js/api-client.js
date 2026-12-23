/* ===========================================================================
 * EduMigration Frontend API Client & Flow Controller
 * Connects existing index.html seamlessly to the Express + SQLite backend
 * following the 4 flow diagrams:
 *   1. Home Page Access
 *   2. Student Login / Sign Up & Dashboard
 *   3. Course Listing -> Course Details -> Enroll -> Course Workspace
 *   4. Free Mock Test -> Login Check -> Instructions -> Listening/Reading/Writing -> Result & Save
 * =========================================================================== */

(function () {
  const TOKEN_KEY = 'edumigration_token';
  const API_BASE = window.EDUMIGRATION_API_BASE || '/api';

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || null,
    user: null,
    authMode: 'login',
    pendingAction: null,
    coursesCache: [],
    currentCourseSlug: null,
    currentCourseData: null,
    currentWorkspaceTab: 'lessons',
    currentDashboardTab: 'courses',
    mockTestsCache: [],
    selectedMockType: 'listening',
    activeMockTest: null,
    mockTimerId: null,
    mockStartedAt: null,
    mockRemainingSec: 0,
    lastMockResult: null,
    forgotMode: false,
    avatarUrl: ''
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr.replace(' ', 'T') + (isoStr.endsWith('Z') ? '' : 'Z'));
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function showToast(message, type = 'success') {
    let wrap = document.getElementById('edu-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'edu-toast-wrap';
      wrap.className = 'fixed bottom-5 right-5 z-[110] flex flex-col gap-2 max-w-sm pointer-events-none px-4 sm:px-0';
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    const colorCls =
      type === 'error'
        ? 'bg-rose-600 text-white border-rose-500'
        : type === 'info'
        ? 'bg-cobalt-950 text-white border-azure-400/40'
        : 'bg-emeraldbrand-600 text-white border-emeraldbrand-500';
    toast.className = `pointer-events-auto px-4 py-3 rounded-2xl border shadow-cool-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all duration-300 ${colorCls}`;
    toast.textContent = message;
    wrap.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 300);
    }, 3600);
  }

  async function getActiveBearerToken() {
    if (typeof window.getFirebaseIdToken === 'function') {
      const fbToken = await window.getFirebaseIdToken();
      if (fbToken) return { token: fbToken, isFirebase: true };
    }
    if (state.token) return { token: state.token, isFirebase: false };
    return { token: null, isFirebase: false };
  }

  async function apiRequest(endpoint, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (!headers.Authorization) {
      const active = await getActiveBearerToken();
      if (active.token) {
        headers.Authorization = `Bearer ${active.token}`;
      }
    }
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined
    });
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    let data = {};
    if (isJson) {
      try {
        data = await res.json();
      } catch (_err) {
        data = {};
      }
    } else {
      const text = await res.text().catch(() => '');
      if (!res.ok) {
        const error = new Error(`Request failed (${res.status}). Check that the backend API server is running.`);
        error.status = res.status;
        throw error;
      }
      if (text.trim().startsWith('<')) {
        const error = new Error(
          'Received HTML instead of JSON from the API. Make sure your Render service is deployed as a Web Service running `npm start` (not a Static Site).'
        );
        error.status = res.status;
        error.code = 'INVALID_API_RESPONSE';
        throw error;
      }
      const error = new Error('Unexpected non-JSON response from API server.');
      error.status = res.status;
      error.code = 'INVALID_API_RESPONSE';
      throw error;
    }
    if (!res.ok) {
      const error = new Error(data.error || `Request failed (${res.status})`);
      error.status = res.status;
      error.code = data.code || '';
      error.data = data;
      throw error;
    }
    return data;
  }

  function setAuthSession(token, user) {
    state.token = token || null;
    state.user = user || null;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    updateAuthNavbar();
  }

  function getSafeAvatarUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    return /^https:\/\//i.test(trimmed) ? trimmed : '';
  }

  function getInitials(name) {
    const parts = String(name || 'S').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'S';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function renderAvatarEl(el, name, avatarUrl) {
    if (!el) return;
    const initials = getInitials(name);
    const safeUrl = getSafeAvatarUrl(avatarUrl);
    el.textContent = '';
    if (safeUrl) {
      const img = document.createElement('img');
      img.src = safeUrl;
      img.alt = String(name || 'Student');
      img.className = 'w-full h-full object-cover';
      img.referrerPolicy = 'no-referrer';
      img.onerror = function () {
        el.textContent = initials;
      };
      el.appendChild(img);
    } else {
      el.textContent = initials;
    }
  }

  window.closeUserMenu = function () {
    const dropdown = document.getElementById('nav-avatar-dropdown');
    const btn = document.getElementById('nav-avatar-btn');
    const chev = document.getElementById('nav-avatar-chevron');
    if (dropdown) dropdown.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (chev) chev.classList.remove('rotate-180');
  };

  window.toggleUserMenu = function (forceState) {
    const dropdown = document.getElementById('nav-avatar-dropdown');
    const btn = document.getElementById('nav-avatar-btn');
    const chev = document.getElementById('nav-avatar-chevron');
    if (!dropdown) return;
    const isHidden = dropdown.classList.contains('hidden');
    const shouldOpen = typeof forceState === 'boolean' ? forceState : isHidden;
    dropdown.classList.toggle('hidden', !shouldOpen);
    if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    if (chev) chev.classList.toggle('rotate-180', shouldOpen);
  };

  function logoutStudent() {
    stopMockTimer();
    state.activeMockTest = null;
    state.pendingAction = null;
    state.avatarUrl = '';
    window.closeUserMenu();
    if (typeof window.firebaseSignOut === 'function') {
      window.firebaseSignOut();
    }
    setAuthSession(null, null);
    showToast('You have been logged out.', 'info');
    navigateTo('home');
  }

  function updateAuthNavbar() {
    const desktopAuthBtn = document.getElementById('nav-auth-btn');
    const desktopUserMenu = document.getElementById('nav-user-menu');
    const mobileAuthBtn = document.getElementById('mob-auth-btn');
    const mobileLogoutBtn = document.getElementById('mob-logout-btn');
    const mobileUserSection = document.getElementById('mob-user-section');

    const isSignedIn = Boolean(state.user && typeof state.user.name === 'string' && state.user.name.trim());

    if (isSignedIn) {
      const fullName = state.user.name.trim();
      const firstName = fullName.split(/\s+/)[0];
      const email = state.user.email || '';

      if (desktopAuthBtn) desktopAuthBtn.classList.add('hidden');
      if (desktopUserMenu) desktopUserMenu.classList.remove('hidden');

      renderAvatarEl(document.getElementById('nav-avatar-circle'), fullName, state.avatarUrl);
      renderAvatarEl(document.getElementById('menu-avatar-circle'), fullName, state.avatarUrl);
      renderAvatarEl(document.getElementById('mob-avatar-circle'), fullName, state.avatarUrl);

      const firstNameEl = document.getElementById('nav-user-first-name');
      if (firstNameEl) firstNameEl.textContent = firstName;
      const menuNameEl = document.getElementById('menu-user-name');
      if (menuNameEl) menuNameEl.textContent = fullName;
      const menuEmailEl = document.getElementById('menu-user-email');
      if (menuEmailEl) menuEmailEl.textContent = email;

      if (mobileUserSection) mobileUserSection.classList.remove('hidden');
      const mobNameEl = document.getElementById('mob-user-name');
      if (mobNameEl) mobNameEl.textContent = fullName;
      const mobEmailEl = document.getElementById('mob-user-email');
      if (mobEmailEl) mobEmailEl.textContent = email;
      if (mobileAuthBtn) mobileAuthBtn.classList.add('hidden');
      if (mobileLogoutBtn) mobileLogoutBtn.classList.remove('hidden');
    } else {
      window.closeUserMenu();
      const label = window.I18N && window.currentLang === 'bn' ? window.I18N.bn.cta_auth : 'Sign Up / Login';

      if (desktopUserMenu) desktopUserMenu.classList.add('hidden');
      if (desktopAuthBtn) {
        desktopAuthBtn.classList.remove('hidden');
        desktopAuthBtn.innerHTML = `<span data-i18n="cta_auth">${escapeHtml(label)}</span>`;
        desktopAuthBtn.setAttribute('onclick', "openAuthModal('login')");
      }

      if (mobileUserSection) mobileUserSection.classList.add('hidden');
      if (mobileLogoutBtn) mobileLogoutBtn.classList.add('hidden');
      if (mobileAuthBtn) {
        mobileAuthBtn.classList.remove('hidden');
        mobileAuthBtn.textContent = label;
        mobileAuthBtn.setAttribute('onclick', "toggleMobileMenu(false); openAuthModal('login')");
      }
    }
  }

  /* -------------------------------------------------------------------------
   * VIEW ROUTING (Preserves existing #home-view & #universities-view)
   * ------------------------------------------------------------------------- */
  const ALL_VIEW_IDS = [
    'home-view',
    'universities-view',
    'courses-view',
    'course-detail-view',
    'course-workspace-view',
    'mock-test-view',
    'dashboard-view'
  ];

  function showOnlyView(activeId) {
    ALL_VIEW_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', id !== activeId);
    });
    if (activeId !== 'mock-test-view') {
      stopMockTimer();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function highlightNav(navKey) {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-nav') === navKey);
    });
  }

  window.navigateTo = function (view, sectionId) {
    if (view === 'universities') {
      showOnlyView('universities-view');
      if (typeof window.renderDirectory === 'function') window.renderDirectory();
      highlightNav('');
      return;
    }
    if (view === 'courses') {
      window.openCoursesPage();
      return;
    }
    if (view === 'mock-tests') {
      window.openMockTestPage();
      return;
    }
    if (view === 'dashboard') {
      window.openStudentDashboard(sectionId || 'courses');
      return;
    }

    showOnlyView('home-view');
    if (sectionId) {
      setTimeout(() => {
        const target = document.getElementById(sectionId);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 45);
      highlightNav(sectionId);
    } else {
      highlightNav('home');
    }
  };

  /* -------------------------------------------------------------------------
   * AUTH MODAL FLOW (student-login.png)
   * ------------------------------------------------------------------------- */
  function setAuthFeedback(message, isError = false) {
    const fb = document.getElementById('auth-feedback');
    if (!fb) return;
    if (!message) {
      fb.classList.add('hidden');
      fb.textContent = '';
      return;
    }
    fb.className = isError
      ? 'text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-xl'
      : 'text-xs font-semibold text-emeraldbrand-600 bg-emeraldbrand-50 border border-emeraldbrand-500/25 p-3 rounded-xl';
    fb.textContent = message;
    fb.classList.remove('hidden');
  }

  function showAuthContextBanner(reason) {
    const banner = document.getElementById('auth-context-banner');
    if (!banner) return;
    if (!reason) {
      banner.classList.add('hidden');
      banner.textContent = '';
      return;
    }
    banner.textContent = reason;
    banner.classList.remove('hidden');
  }

  window.switchAuthTab = function (mode) {
    state.authMode = mode === 'signup' ? 'signup' : 'login';
    state.forgotMode = false;
    const isSignup = state.authMode === 'signup';
    const titleEl = document.getElementById('auth-modal-title');
    const submitEl = document.getElementById('auth-submit-btn');
    const signupFields = document.getElementById('auth-signup-fields');
    const forgotBox = document.getElementById('auth-forgot-box');
    const passwordInput = document.getElementById('auth-password');
    const authForm = document.getElementById('auth-form');
    const demoHint = document.getElementById('auth-demo-hint');

    if (authForm) authForm.classList.remove('hidden');
    if (forgotBox) forgotBox.classList.add('hidden');
    if (titleEl) titleEl.textContent = isSignup ? 'Create Student Account' : 'Student Login';
    if (submitEl) submitEl.textContent = isSignup ? 'Create Account' : 'Login';
    if (signupFields) signupFields.classList.toggle('hidden', !isSignup);
    if (demoHint) demoHint.classList.toggle('hidden', isSignup);

    ['auth-name', 'auth-phone'].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp) inp.required = isSignup;
    });
    if (passwordInput) passwordInput.required = true;

    const tabSignup = document.getElementById('auth-tab-signup');
    const tabLogin = document.getElementById('auth-tab-login');
    if (tabSignup) {
      tabSignup.className = isSignup
        ? 'py-2 rounded-lg text-xs font-bold bg-azure-500 text-white transition-colors'
        : 'py-2 rounded-lg text-xs font-bold text-slatecopy hover:text-cobalt-950 transition-colors';
    }
    if (tabLogin) {
      tabLogin.className = !isSignup
        ? 'py-2 rounded-lg text-xs font-bold bg-azure-500 text-white transition-colors'
        : 'py-2 rounded-lg text-xs font-bold text-slatecopy hover:text-cobalt-950 transition-colors';
    }
    setAuthFeedback('');
  };

  window.openAuthModal = function (mode = 'login', reason = '') {
    window.switchAuthTab(mode);
    showAuthContextBanner(reason);
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.remove('hidden');
  };

  window.closeAuthModal = function () {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.add('hidden');
    setAuthFeedback('');
    showAuthContextBanner('');
  };

  window.fillDemoCredentials = function () {
    window.switchAuthTab('login');
    const email = document.getElementById('auth-email');
    const pass = document.getElementById('auth-password');
    if (email) email.value = 'student@edumigration.demo';
    if (pass) pass.value = 'EduDemo123!';
  };

  window.triggerForgetPass = function () {
    state.forgotMode = true;
    const authForm = document.getElementById('auth-form');
    const forgotBox = document.getElementById('auth-forgot-box');
    const titleEl = document.getElementById('auth-modal-title');
    if (authForm) authForm.classList.add('hidden');
    if (forgotBox) forgotBox.classList.remove('hidden');
    if (titleEl) titleEl.textContent = 'Forgot Password';
    const fEmail = document.getElementById('forgot-email');
    const loginEmail = document.getElementById('auth-email');
    if (fEmail && loginEmail && loginEmail.value) fEmail.value = loginEmail.value;
    const fb = document.getElementById('forgot-feedback');
    if (fb) fb.classList.add('hidden');
  };

  window.submitForgotPassword = async function (e) {
    e.preventDefault();
    const email = document.getElementById('forgot-email')?.value.trim() || '';
    const phone = document.getElementById('forgot-phone')?.value.trim() || '';
    const fb = document.getElementById('forgot-feedback');
    try {
      const data = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email, phone }
      });
      if (fb) {
        fb.className = 'text-xs font-semibold text-emeraldbrand-600 bg-emeraldbrand-50 border border-emeraldbrand-500/25 p-3 rounded-xl space-y-2';
        fb.innerHTML = `<p>${escapeHtml(data.message)}</p><a href="${escapeHtml(data.whatsapp_url)}" target="_blank" rel="noopener noreferrer" class="inline-block px-3 py-1.5 rounded-lg bg-emeraldbrand-600 text-white font-bold">Open WhatsApp Support &rarr;</a>`;
        fb.classList.remove('hidden');
      }
    } catch (err) {
      if (fb) {
        fb.className = 'text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-xl';
        fb.textContent = err.message;
        fb.classList.remove('hidden');
      }
    }
  };

  async function executePendingAction() {
    const action = state.pendingAction;
    state.pendingAction = null;
    if (!action) {
      await window.openStudentDashboard('courses');
      return;
    }
    if (action.type === 'dashboard') {
      await window.openStudentDashboard(action.tab || 'courses');
    } else if (action.type === 'enroll') {
      await performEnrollAndOpenWorkspace(action.slug);
    } else if (action.type === 'mock_instructions') {
      await window.openMockTestPage('instructions', action.testType);
    } else if (action.type === 'mock_start') {
      await window.startSelectedMockTest(action.testType);
    } else {
      await window.openStudentDashboard('courses');
    }
  }

  function requireLoginThen(action, reasonText) {
    if (state.user) {
      return true;
    }
    state.pendingAction = action;
    window.openAuthModal('login', reasonText);
    return false;
  }

  window.signInWithGoogleAccount = async function () {
    const btn = document.getElementById('google-signin-btn');
    if (typeof window.firebaseSignInWithGoogle !== 'function') {
      setAuthFeedback('Google Sign-In is still loading. Please try again in a moment.', true);
      return;
    }
    if (btn) btn.disabled = true;
    setAuthFeedback('');
    try {
      const { user: fbUser, idToken } = await window.firebaseSignInWithGoogle();
      const data = await apiRequest('/auth/firebase', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` }
      });
      if (!data || !data.user || !data.user.name) {
        throw new Error('Unable to sync Google account with server.');
      }
      state.avatarUrl = getSafeAvatarUrl(fbUser?.photoURL || '');
      // Never persist Firebase ID tokens in localStorage; fetched fresh per request
      setAuthSession(null, data.user);
      setAuthFeedback(data.message || 'Signed in with Google!', false);
      showToast(`Welcome, ${data.user.name}!`, 'success');
      setTimeout(() => {
        window.closeAuthModal();
        executePendingAction();
      }, 300);
    } catch (err) {
      const msg =
        err?.code === 'auth/popup-closed-by-user'
          ? 'Google sign-in popup was closed.'
          : err?.message || 'Unable to sign in with Google.';
      setAuthFeedback(msg, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  /* -------------------------------------------------------------------------
   * COURSE LISTING -> DETAILS -> ENROLL -> WORKSPACE (mermaid-diagram.png)
   * ------------------------------------------------------------------------- */
  async function loadCourses() {
    const data = await apiRequest('/courses');
    state.coursesCache = data.courses || [];
    return state.coursesCache;
  }

  window.openCoursesPage = async function () {
    showOnlyView('courses-view');
    highlightNav('ielts-success');
    const grid = document.getElementById('courses-list-grid');
    if (grid) {
      grid.innerHTML = `<div class="col-span-full py-12 text-center text-sm text-slatecopy">Loading courses from server...</div>`;
    }
    try {
      const courses = await loadCourses();
      renderCoursesGrid(courses);
    } catch (err) {
      if (grid) {
        grid.innerHTML = `<div class="col-span-full py-10 text-center text-sm text-rose-600">${escapeHtml(err.message)}</div>`;
      }
    }
  };

  function renderCoursesGrid(courses) {
    const grid = document.getElementById('courses-list-grid');
    if (!grid) return;
    if (!courses.length) {
      grid.innerHTML = `<p class="col-span-full text-center text-sm text-slatecopy py-8">No courses available.</p>`;
      return;
    }
    grid.innerHTML = courses
      .map((c) => {
        const enrolled = c.enrollment?.is_enrolled;
        const pct = c.enrollment?.progress_percent || 0;
        return `
        <article class="bg-white rounded-3xl border border-coolborder hover:border-azure-400 shadow-cool-sm p-6 flex flex-col justify-between gap-5 transition-all">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-full bg-azure-50 border border-azure-100 text-azure-600 font-display font-bold text-[11px]">${escapeHtml(c.category)}</span>
              ${enrolled
                ? `<span class="px-2.5 py-1 rounded-full bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-emeraldbrand-600 font-display font-bold text-[11px]">Enrolled · ${pct}%</span>`
                : `<span class="font-display font-extrabold text-xs text-cobalt-950">${escapeHtml(c.price_label)}</span>`}
            </div>
            <div>
              <h3 class="font-display font-extrabold text-lg text-cobalt-950">${escapeHtml(c.title)}</h3>
              <p class="text-xs font-semibold text-tealbrand mt-0.5">${escapeHtml(c.level)} &bull; ${escapeHtml(c.duration)}</p>
            </div>
            <p class="text-xs sm:text-sm text-slatecopy leading-relaxed">${escapeHtml(c.short_desc)}</p>
            <div class="flex flex-wrap gap-2 text-[11px] font-semibold text-slatecopy pt-1">
              <span class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder">${c.stats.modules} Modules</span>
              <span class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder">${c.stats.lessons} Lessons</span>
              <span class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder">${c.stats.assignments} Assignments</span>
            </div>
          </div>
          <div class="pt-4 border-t border-coolborder flex items-center justify-between gap-2">
            <button type="button" onclick="openCourseDetail('${escapeHtml(c.slug)}')" class="flex-1 py-2.5 px-4 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder hover:border-azure-400 text-cobalt-950 font-display font-bold text-xs transition-colors">
              Course Details &rarr;
            </button>
            <button type="button" onclick="enrollOrAccessCourse('${escapeHtml(c.slug)}')" class="btn-azure py-2.5 px-4 rounded-xl font-display font-bold text-xs shrink-0">
              ${enrolled ? 'Continue' : 'Enroll Now'}
            </button>
          </div>
        </article>`;
      })
      .join('');
  }

  window.openCourseDetail = async function (slug) {
    state.currentCourseSlug = slug;
    showOnlyView('course-detail-view');
    highlightNav('ielts-success');
    const mount = document.getElementById('course-detail-mount');
    if (mount) {
      mount.innerHTML = `<div class="py-16 text-center text-sm text-slatecopy">Loading course details...</div>`;
    }
    try {
      const data = await apiRequest(`/courses/${encodeURIComponent(slug)}`);
      state.currentCourseData = data.course;
      renderCourseDetail(data.course);
    } catch (err) {
      if (mount) {
        mount.innerHTML = `<div class="py-12 text-center text-sm text-rose-600">${escapeHtml(err.message)}</div>`;
      }
    }
  };

  function renderCourseDetail(c) {
    const mount = document.getElementById('course-detail-mount');
    if (!mount) return;
    const enrolled = c.enrollment?.is_enrolled;
    const mentor = c.mentor || {
      name: 'Senior Mentor',
      role: 'EduMigration Instructor',
      specialty: 'IELTS & Study Abroad',
      experience: 'Experienced faculty',
      bio: 'Dedicated to guiding students step-by-step.',
      initials: 'EM',
      avatar_color: '#128BFF'
    };

    const modulesHtml = (c.modules || [])
      .map(
        (m, idx) => `
      <div class="rounded-2xl border border-coolborder bg-ice/60 overflow-hidden">
        <div class="px-5 py-3.5 bg-white border-b border-coolborder flex items-start justify-between gap-3">
          <div>
            <p class="font-display font-bold text-sm text-cobalt-950">${escapeHtml(m.title)}</p>
            <p class="text-xs text-slatecopy mt-0.5">${escapeHtml(m.description)}</p>
          </div>
          <span class="shrink-0 px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 text-[10px] font-bold">Module ${idx + 1}</span>
        </div>
        <ul class="divide-y divide-coolborder/70">
          ${m.lessons
            .map(
              (l) => `
            <li class="px-5 py-3 flex items-center justify-between gap-3 text-xs">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="px-2 py-0.5 rounded-md bg-white border border-coolborder text-[10px] font-bold uppercase text-tealbrand shrink-0">${escapeHtml(l.lesson_type)}</span>
                <span class="font-semibold text-cobalt-900 truncate">${escapeHtml(l.title)}</span>
              </div>
              <span class="text-slatecopy shrink-0">${l.duration_min} min</span>
            </li>`
            )
            .join('')}
        </ul>
      </div>`
      )
      .join('');

    const benefitsHtml = (c.benefits || [])
      .map(
        (b) => `
      <li class="flex items-start gap-2.5 text-xs sm:text-sm text-cobalt-900">
        <span class="w-5 h-5 rounded-full bg-emeraldbrand-50 text-emeraldbrand-600 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">&#10003;</span>
        <span>${escapeHtml(b)}</span>
      </li>`
      )
      .join('');

    mount.innerHTML = `
      <div class="bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-azure-600 text-white rounded-3xl p-6 sm:p-8 shadow-cool-lg">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div class="space-y-3 max-w-2xl">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-display font-bold">${escapeHtml(c.category)}</span>
              <span class="px-3 py-1 rounded-full bg-tealbrand/30 border border-white/20 text-[11px] font-display font-bold">${escapeHtml(c.level)}</span>
              ${enrolled ? `<span class="px-3 py-1 rounded-full bg-emeraldbrand-500 text-white text-[11px] font-display font-bold">Enrolled · ${c.enrollment.progress_percent}%</span>` : ''}
            </div>
            <h1 class="font-display font-extrabold text-2xl sm:text-4xl leading-tight">${escapeHtml(c.title)}</h1>
            <p class="text-sm text-azure-100 leading-relaxed">${escapeHtml(c.short_desc)}</p>
            <div class="flex flex-wrap gap-4 pt-1 text-xs text-white/90 font-semibold">
              <span>Duration: ${escapeHtml(c.duration)}</span>
              <span>&bull;</span>
              <span>Schedule: ${escapeHtml(c.schedule)}</span>
              <span>&bull;</span>
              <span>Fee: ${escapeHtml(c.price_label)}</span>
            </div>
          </div>
          <div class="shrink-0 flex flex-col gap-2.5 sm:min-w-[230px]">
            <button type="button" onclick="enrollOrAccessCourse('${escapeHtml(c.slug)}')" class="w-full py-3.5 px-6 rounded-2xl bg-white text-cobalt-950 hover:bg-azure-50 font-display font-extrabold text-sm shadow-lg transition-colors">
              ${enrolled ? 'Access Course Dashboard →' : 'Enroll / Access Course →'}
            </button>
            <button type="button" onclick="selectCourseForApply('IELTS Training Center', '${escapeHtml(c.title)}')" class="w-full py-2.5 px-5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-display font-bold text-xs transition-colors">
              Book Free Counseling Call
            </button>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        <div class="lg:col-span-8 space-y-6">
          <!-- Course Overview -->
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-3">
            <h2 class="font-display font-extrabold text-lg text-cobalt-950">Course Overview</h2>
            <p class="text-sm text-slatecopy leading-relaxed">${escapeHtml(c.overview)}</p>
          </div>

          <!-- Course Modules -->
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-display font-extrabold text-lg text-cobalt-950">Course Modules</h2>
              <span class="text-xs font-bold text-azure-600">${c.stats.modules} Modules &bull; ${c.stats.lessons} Lessons</span>
            </div>
            <div class="space-y-4">${modulesHtml}</div>
          </div>
        </div>

        <div class="lg:col-span-4 space-y-6">
          <!-- Mentor Information -->
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <h2 class="font-display font-extrabold text-lg text-cobalt-950">Mentor Information</h2>
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-2xl text-white font-display font-extrabold text-base flex items-center justify-center shrink-0" style="background:${escapeHtml(mentor.avatar_color || '#128BFF')}">${escapeHtml(mentor.initials || 'EM')}</div>
              <div>
                <p class="font-display font-bold text-sm text-cobalt-950">${escapeHtml(mentor.name)}</p>
                <p class="text-xs font-semibold text-azure-600">${escapeHtml(mentor.role)}</p>
              </div>
            </div>
            ${mentor.experience ? `<p class="text-xs font-semibold text-tealbrand bg-teal-50 border border-teal-500/20 px-3 py-2 rounded-xl">${escapeHtml(mentor.experience)}</p>` : ''}
            <p class="text-xs text-slatecopy leading-relaxed">${escapeHtml(mentor.bio)}</p>
          </div>

          <!-- Course Benefits -->
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <h2 class="font-display font-extrabold text-lg text-cobalt-950">Course Benefits</h2>
            <ul class="space-y-2.5">${benefitsHtml}</ul>
            <button type="button" onclick="enrollOrAccessCourse('${escapeHtml(c.slug)}')" class="btn-azure w-full py-3 rounded-2xl font-display font-bold text-sm mt-2">
              ${enrolled ? 'Open My Course Dashboard →' : 'Enroll Now →'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  window.enrollOrAccessCourse = async function (slug) {
    if (!requireLoginThen({ type: 'enroll', slug }, 'Please log in or sign up to enroll and access your course dashboard.')) {
      return;
    }
    await performEnrollAndOpenWorkspace(slug);
  };

  async function performEnrollAndOpenWorkspace(slug) {
    try {
      const res = await apiRequest(`/courses/${encodeURIComponent(slug)}/enroll`, { method: 'POST' });
      showToast(res.message || 'Course access unlocked!', 'success');
      await window.openCourseWorkspace(slug, 'lessons');
    } catch (err) {
      if (err.status === 401) {
        state.pendingAction = { type: 'enroll', slug };
        window.openAuthModal('login', err.message);
      } else {
        showToast(err.message, 'error');
      }
    }
  }

  window.openCourseWorkspace = async function (slug, tab = 'lessons') {
    if (!requireLoginThen({ type: 'enroll', slug }, 'Please log in to open your enrolled course dashboard.')) {
      return;
    }
    state.currentCourseSlug = slug;
    state.currentWorkspaceTab = tab;
    showOnlyView('course-workspace-view');
    highlightNav('');
    const mount = document.getElementById('course-workspace-mount');
    if (mount) {
      mount.innerHTML = `<div class="py-16 text-center text-sm text-slatecopy">Loading your course workspace...</div>`;
    }
    try {
      const data = await apiRequest(`/courses/${encodeURIComponent(slug)}/workspace`);
      renderCourseWorkspace(data.workspace);
    } catch (err) {
      if (err.code === 'ENROLLMENT_REQUIRED') {
        await performEnrollAndOpenWorkspace(slug);
      } else {
        if (mount) mount.innerHTML = `<div class="py-12 text-center text-sm text-rose-600">${escapeHtml(err.message)}</div>`;
      }
    }
  };

  window.switchWorkspaceTab = function (tab) {
    state.currentWorkspaceTab = tab;
    if (state.currentCourseSlug) {
      window.openCourseWorkspace(state.currentCourseSlug, tab);
    }
  };

  function renderCourseWorkspace(ws) {
    const mount = document.getElementById('course-workspace-mount');
    if (!mount) return;
    const pct = ws.enrollment.progress_percent || 0;
    const tab = state.currentWorkspaceTab || 'lessons';

    const tabBtn = (key, label) => `
      <button type="button" onclick="switchWorkspaceTab('${key}')"
        class="px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold transition-colors ${tab === key ? 'bg-cobalt-950 text-white shadow-sm' : 'bg-white text-slatecopy border border-coolborder hover:border-azure-400'}">
        ${label}
      </button>`;

    let bodyHtml = '';
    if (tab === 'lessons') {
      bodyHtml = (ws.modules || [])
        .map(
          (m) => `
        <div class="bg-white rounded-3xl border border-coolborder shadow-cool-sm overflow-hidden">
          <div class="px-5 py-4 bg-ice/70 border-b border-coolborder">
            <h3 class="font-display font-bold text-base text-cobalt-950">${escapeHtml(m.title)}</h3>
            <p class="text-xs text-slatecopy mt-0.5">${escapeHtml(m.description)}</p>
          </div>
          <div class="divide-y divide-coolborder/80">
            ${m.lessons
              .map(
                (l) => `
              <div class="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                  <button type="button" onclick="toggleLessonCompletion('${escapeHtml(ws.slug)}', ${l.id}, ${!l.completed})"
                    class="w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${l.completed ? 'bg-emeraldbrand-500 border-emeraldbrand-500 text-white' : 'border-slate-300 hover:border-azure-500 bg-white'}"
                    aria-label="Mark lesson complete">
                    ${l.completed ? '&#10003;' : ''}
                  </button>
                  <div class="min-w-0">
                    <p class="text-sm font-bold ${l.completed ? 'text-slate-500 line-through' : 'text-cobalt-950'}">${escapeHtml(l.title)}</p>
                    <p class="text-xs text-slatecopy mt-0.5">${escapeHtml(l.summary)}</p>
                    <div class="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-semibold">
                      <span class="px-2 py-0.5 rounded bg-azure-50 text-azure-600 uppercase">${escapeHtml(l.lesson_type)}</span>
                      <span class="text-slatecopy">${l.duration_min} mins</span>
                      ${l.completed ? `<span class="text-emeraldbrand-600">Completed ${formatDate(l.completed_at)}</span>` : ''}
                    </div>
                  </div>
                </div>
                <button type="button" onclick="toggleLessonCompletion('${escapeHtml(ws.slug)}', ${l.id}, ${!l.completed})"
                  class="shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${l.completed ? 'bg-emeraldbrand-50 text-emeraldbrand-600 border border-emeraldbrand-500/20' : 'btn-azure'}">
                  ${l.completed ? 'Completed ✓' : 'Mark Complete'}
                </button>
              </div>`
              )
              .join('')}
          </div>
        </div>`
        )
        .join('');
    } else if (tab === 'progress') {
      const moduleBars = (ws.modules || [])
        .map((m) => {
          const total = m.lessons.length || 1;
          const done = m.lessons.filter((l) => l.completed).length;
          const mpct = Math.round((done / total) * 100);
          return `
          <div class="p-4 rounded-2xl bg-ice/70 border border-coolborder space-y-2">
            <div class="flex items-center justify-between gap-2 text-xs font-bold">
              <span class="text-cobalt-950">${escapeHtml(m.title)}</span>
              <span class="text-azure-600">${done}/${total} (${mpct}%)</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div class="h-full rounded-full bg-gradient-to-r from-azure-500 to-tealbrand transition-all duration-300" style="width:${mpct}%"></div>
            </div>
          </div>`;
        })
        .join('');

      bodyHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Overall Completion</p>
            <p class="font-display font-extrabold text-3xl text-azure-600 mt-1">${pct}%</p>
          </div>
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Lessons Finished</p>
            <p class="font-display font-extrabold text-3xl text-cobalt-950 mt-1">${ws.enrollment.completed_lessons}/${ws.enrollment.total_lessons}</p>
          </div>
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Assignments Submitted</p>
            <p class="font-display font-extrabold text-3xl text-emeraldbrand-600 mt-1">${ws.enrollment.submitted_assignments}/${ws.enrollment.total_assignments}</p>
          </div>
        </div>
        <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">Module-by-Module Progress</h3>
          ${moduleBars}
        </div>
      `;
    } else {
      bodyHtml = (ws.assignments || [])
        .map((a) => {
          const sub = a.submission;
          return `
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 class="font-display font-bold text-base text-cobalt-950">${escapeHtml(a.title)}</h3>
                <p class="text-xs text-tealbrand font-semibold mt-0.5">Target: ${escapeHtml(a.due_label)} &bull; Max Score: ${a.max_score}</p>
              </div>
              ${sub
                ? `<span class="px-3 py-1 rounded-full bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-emeraldbrand-600 text-xs font-bold self-start sm:self-auto">Submitted ${formatDate(sub.submitted_at)}</span>`
                : `<span class="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold self-start sm:self-auto">Pending</span>`}
            </div>
            <p class="text-xs sm:text-sm text-slatecopy leading-relaxed bg-ice/70 border border-coolborder rounded-2xl p-4">${escapeHtml(a.instructions)}</p>
            ${sub ? `<div class="p-3.5 rounded-2xl bg-emeraldbrand-50/70 border border-emeraldbrand-500/20 text-xs text-cobalt-900 space-y-1"><p class="font-bold text-emeraldbrand-600">Saved Feedback:</p><p>${escapeHtml(sub.feedback)}</p></div>` : ''}
            <form onsubmit="submitCourseAssignment(event, '${escapeHtml(ws.slug)}', ${a.id})" class="space-y-3">
              <textarea id="asg-text-${a.id}" rows="4" required minlength="15" placeholder="Write your assignment answer or essay draft here..." class="w-full rounded-2xl border border-coolborder bg-ice/50 px-4 py-3 text-sm focus:bg-white focus:border-azure-500 focus:outline-none">${escapeHtml(sub ? sub.submission_text : '')}</textarea>
              <input id="asg-link-${a.id}" type="url" value="${escapeHtml(sub ? sub.resource_link : '')}" placeholder="Optional Google Doc / Drive link" class="w-full rounded-xl border border-coolborder bg-ice/50 px-4 py-2.5 text-xs focus:bg-white focus:border-azure-500 focus:outline-none" />
              <button type="submit" class="btn-azure px-5 py-2.5 rounded-xl font-display font-bold text-xs">${sub ? 'Update Submission' : 'Submit Assignment'}</button>
            </form>
          </div>`;
        })
        .join('');
    }

    mount.innerHTML = `
      <div class="bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-tealbrand text-white rounded-3xl p-6 sm:p-7 shadow-cool-lg">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1.5">
            <span class="text-[11px] font-display font-bold uppercase tracking-widest text-azure-200">Student Course Dashboard</span>
            <h1 class="font-display font-extrabold text-2xl sm:text-3xl">${escapeHtml(ws.title)}</h1>
            <p class="text-xs sm:text-sm text-azure-100">${escapeHtml(ws.mentor?.name || 'Mentor')} &bull; ${escapeHtml(ws.schedule)}</p>
          </div>
          <div class="bg-white/10 border border-white/20 rounded-2xl p-4 min-w-[210px] space-y-2">
            <div class="flex items-center justify-between text-xs font-bold">
              <span>Course Progress</span>
              <span>${pct}%</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-white/20 overflow-hidden">
              <div class="h-full rounded-full bg-emeraldbrand-500 transition-all duration-300" style="width:${pct}%"></div>
            </div>
            <p class="text-[11px] text-azure-100">${ws.enrollment.completed_lessons} of ${ws.enrollment.total_lessons} lessons completed</p>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 mt-6">
        <div class="flex flex-wrap gap-2">
          ${tabBtn('lessons', 'Lessons & Resources')}
          ${tabBtn('progress', 'Progress Tracking')}
          ${tabBtn('assignments', 'Assignments')}
        </div>
        <button type="button" onclick="openStudentDashboard('courses')" class="text-xs font-bold text-azure-600 hover:underline">&larr; All My Enrolled Courses</button>
      </div>

      <div class="space-y-5 mt-5">${bodyHtml}</div>
    `;
  }

  window.toggleLessonCompletion = async function (slug, lessonId, completed) {
    try {
      await apiRequest(`/courses/${encodeURIComponent(slug)}/lessons/${lessonId}/toggle`, {
        method: 'POST',
        body: { completed }
      });
      showToast(completed ? 'Lesson marked complete!' : 'Lesson marked incomplete.', 'success');
      await window.openCourseWorkspace(slug, state.currentWorkspaceTab);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  window.submitCourseAssignment = async function (event, slug, assignmentId) {
    event.preventDefault();
    const text = document.getElementById(`asg-text-${assignmentId}`)?.value.trim() || '';
    const link = document.getElementById(`asg-link-${assignmentId}`)?.value.trim() || '';
    try {
      const res = await apiRequest(`/courses/${encodeURIComponent(slug)}/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: { submission_text: text, resource_link: link }
      });
      showToast(res.message || 'Assignment submitted!', 'success');
      await window.openCourseWorkspace(slug, 'assignments');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  /* -------------------------------------------------------------------------
   * FREE MOCK TEST FLOW (mock-test.png)
   * Landing -> Info -> Start -> Login Check -> Instructions -> Type -> Test -> Submit -> Score & Analysis -> Save
   * ------------------------------------------------------------------------- */
  function stopMockTimer() {
    if (state.mockTimerId) {
      clearInterval(state.mockTimerId);
      state.mockTimerId = null;
    }
  }

  function formatTimer(sec) {
    const s = Math.max(0, sec);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  window.openMockTestPage = async function (step = 'landing', preferredType = '') {
    if (preferredType) state.selectedMockType = preferredType;
    showOnlyView('mock-test-view');
    highlightNav('mock-test');

    if (step === 'instructions') {
      if (!requireLoginThen({ type: 'mock_instructions', testType: state.selectedMockType }, 'Please log in or sign up to start your Free Mock Test and save your results to your dashboard.')) {
        return;
      }
    }

    const mount = document.getElementById('mock-test-mount');
    if (mount && !state.mockTestsCache.length) {
      mount.innerHTML = `<div class="py-16 text-center text-sm text-slatecopy">Loading Free Mock Test hub...</div>`;
    }
    try {
      const data = await apiRequest('/mock-tests');
      state.mockTestsCache = data.mock_tests || [];
      if (step === 'instructions') {
        renderMockInstructions();
      } else {
        renderMockLanding();
      }
    } catch (err) {
      if (mount) mount.innerHTML = `<div class="py-12 text-center text-sm text-rose-600">${escapeHtml(err.message)}</div>`;
    }
  };

  function renderMockLanding() {
    const mount = document.getElementById('mock-test-mount');
    if (!mount) return;
    const tests = state.mockTestsCache;
    const badges = {
      listening: { icon: '&#127911;', color: 'bg-azure-50 text-azure-600 border-azure-200' },
      reading: { icon: '&#128214;', color: 'bg-teal-50 text-tealbrand border-teal-500/20' },
      writing: { icon: '&#9997;&#65039;', color: 'bg-emeraldbrand-50 text-emeraldbrand-600 border-emeraldbrand-500/20' }
    };

    mount.innerHTML = `
      <div class="bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-azure-600 text-white rounded-3xl p-6 sm:p-10 shadow-cool-lg">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div class="space-y-3 max-w-2xl">
            <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-display font-bold uppercase tracking-wider">Free Mock Test Landing</span>
            <h1 class="font-display font-extrabold text-2xl sm:text-4xl leading-tight">IELTS Free Mock Test</h1>
            <p class="text-sm text-azure-100 leading-relaxed">Take realistic Computer-Delivered style mock tests in Listening, Reading, and Writing. Receive instant Band score estimates, skill-wise performance analysis, and automatically save every result to your Student Dashboard.</p>
          </div>
          <div class="shrink-0">
            <button type="button" onclick="handleStartFreeMockClick()" class="w-full sm:w-auto py-4 px-7 rounded-2xl bg-white text-cobalt-950 hover:bg-azure-50 font-display font-extrabold text-sm shadow-lg transition-colors">
              Start Free Mock Test &rarr;
            </button>
            ${!state.user ? `<p class="text-[11px] text-azure-100 text-center mt-2">Login required to start &amp; save score</p>` : `<p class="text-[11px] text-emerald-200 text-center mt-2">Logged in as ${escapeHtml(state.user.name)}</p>`}
          </div>
        </div>
      </div>

      <!-- Test Information Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
        ${tests
          .map((t) => {
            const b = badges[t.test_type] || badges.listening;
            const attempts = t.user_stats?.attempts || 0;
            const best = t.user_stats?.best_band;
            return `
            <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm flex flex-col justify-between gap-4">
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="w-11 h-11 rounded-2xl border ${b.color} flex items-center justify-center text-xl">${b.icon}</span>
                  <span class="px-2.5 py-1 rounded-full bg-ice border border-coolborder text-[11px] font-bold text-cobalt-900">${t.duration_minutes} mins</span>
                </div>
                <div>
                  <h2 class="font-display font-extrabold text-lg text-cobalt-950">${escapeHtml(t.title)}</h2>
                  <p class="text-xs font-semibold text-azure-600 mt-0.5">${escapeHtml(t.subtitle)}</p>
                </div>
                <p class="text-xs text-slatecopy leading-relaxed">${escapeHtml(t.description)}</p>
                ${attempts > 0 ? `<p class="text-[11px] font-bold text-emeraldbrand-600 bg-emeraldbrand-50 px-3 py-1.5 rounded-xl">Saved Attempts: ${attempts} &bull; Best Band: ${best}</p>` : ''}
              </div>
              <button type="button" onclick="handleStartFreeMockClick('${escapeHtml(t.test_type)}')" class="w-full py-2.5 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder hover:border-azure-400 text-cobalt-950 font-display font-bold text-xs transition-colors">
                Start ${escapeHtml(t.test_type.charAt(0).toUpperCase() + t.test_type.slice(1))} &rarr;
              </button>
            </div>`;
          })
          .join('')}
      </div>

      <!-- How It Works Stepper -->
      <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm mt-6">
        <h3 class="font-display font-extrabold text-base text-cobalt-950 mb-4">Mock Test Process</h3>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div class="p-3.5 rounded-2xl bg-ice border border-coolborder"><span class="font-display font-extrabold text-azure-600">01</span><p class="font-bold text-cobalt-950 mt-1">Login / Sign Up</p><p class="text-slatecopy mt-0.5">Save progress securely</p></div>
          <div class="p-3.5 rounded-2xl bg-ice border border-coolborder"><span class="font-display font-extrabold text-azure-600">02</span><p class="font-bold text-cobalt-950 mt-1">Read Instructions</p><p class="text-slatecopy mt-0.5">Select Listening, Reading or Writing</p></div>
          <div class="p-3.5 rounded-2xl bg-ice border border-coolborder"><span class="font-display font-extrabold text-azure-600">03</span><p class="font-bold text-cobalt-950 mt-1">Start &amp; Submit</p><p class="text-slatecopy mt-0.5">Timed interactive exam</p></div>
          <div class="p-3.5 rounded-2xl bg-ice border border-coolborder"><span class="font-display font-extrabold text-emeraldbrand-600">04</span><p class="font-bold text-cobalt-950 mt-1">Score &amp; Save</p><p class="text-slatecopy mt-0.5">Auto-saved to Dashboard</p></div>
        </div>
      </div>
    `;
  }

  window.handleStartFreeMockClick = function (testType) {
    const type = testType || state.selectedMockType || 'listening';
    state.selectedMockType = type;
    if (!requireLoginThen({ type: 'mock_instructions', testType: type }, 'Please log in or create a free account to view instructions, take the mock test, and save your score.')) {
      return;
    }
    showOnlyView('mock-test-view');
    renderMockInstructions();
  };

  function renderMockInstructions() {
    const mount = document.getElementById('mock-test-mount');
    if (!mount) return;
    const tests = state.mockTestsCache;
    const selected = tests.find((t) => t.test_type === state.selectedMockType) || tests[0];
    if (!selected) return;
    state.selectedMockType = selected.test_type;

    mount.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-6">
        <div class="bg-white rounded-3xl border border-coolborder p-6 sm:p-8 shadow-cool-lg space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="font-display text-[11px] font-bold uppercase tracking-widest text-azure-600">Step 2 &bull; Instructions &amp; Test Type</span>
              <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-cobalt-950 mt-1">Mock Test Instructions</h1>
            </div>
            <button type="button" onclick="openMockTestPage('landing')" class="text-xs font-bold text-slatecopy hover:text-azure-600">&larr; Back to Overview</button>
          </div>

          <!-- Select Test Type -->
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-cobalt-950 mb-3">Select Test Type</p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${tests
                .map((t) => {
                  const active = t.test_type === selected.test_type;
                  return `
                  <button type="button" onclick="selectMockType('${escapeHtml(t.test_type)}')"
                    class="text-left p-4 rounded-2xl border-2 transition-all ${active ? 'border-azure-500 bg-azure-50 shadow-sm' : 'border-coolborder bg-ice/60 hover:border-azure-300'}">
                    <p class="font-display font-extrabold text-sm text-cobalt-950 capitalize">${escapeHtml(t.test_type)}</p>
                    <p class="text-[11px] text-slatecopy mt-1">${t.duration_minutes} mins &bull; ${t.total_questions} ${t.test_type === 'writing' ? 'Task' : 'Questions'}</p>
                  </button>`;
                })
                .join('')}
            </div>
          </div>

          <!-- Selected Test Instructions -->
          <div class="rounded-2xl bg-ice/80 border border-coolborder p-5 space-y-3">
            <h2 class="font-display font-bold text-base text-cobalt-950">${escapeHtml(selected.title)} — ${escapeHtml(selected.subtitle)}</h2>
            <ul class="space-y-2">
              ${(selected.instructions || [])
                .map(
                  (line) => `<li class="flex items-start gap-2 text-xs sm:text-sm text-slatecopy"><span class="text-azure-600 font-bold mt-0.5">&bull;</span><span>${escapeHtml(line)}</span></li>`
                )
                .join('')}
            </ul>
          </div>

          <div class="flex flex-col sm:flex-row gap-3">
            <button type="button" onclick="startSelectedMockTest('${escapeHtml(selected.test_type)}')" class="btn-azure flex-1 py-3.5 px-6 rounded-2xl font-display font-extrabold text-sm">
              Start ${escapeHtml(selected.test_type.charAt(0).toUpperCase() + selected.test_type.slice(1))} Test Now &rarr;
            </button>
          </div>
        </div>
      </div>
    `;
  }

  window.selectMockType = function (type) {
    state.selectedMockType = type;
    renderMockInstructions();
  };

  window.startSelectedMockTest = async function (type) {
    if (!requireLoginThen({ type: 'mock_start', testType: type }, 'Please log in to start this mock test.')) {
      return;
    }
    const mount = document.getElementById('mock-test-mount');
    if (mount) mount.innerHTML = `<div class="py-16 text-center text-sm text-slatecopy">Preparing your ${escapeHtml(type)} mock test...</div>`;
    try {
      const data = await apiRequest(`/mock-tests/${encodeURIComponent(type)}/start`);
      state.activeMockTest = data.test;
      state.mockStartedAt = Date.now();
      state.mockRemainingSec = data.test.duration_minutes * 60;
      renderActiveMockRunner(data.test);
      stopMockTimer();
      state.mockTimerId = setInterval(() => {
        state.mockRemainingSec -= 1;
        const timerEl = document.getElementById('mock-timer-readout');
        if (timerEl) timerEl.textContent = formatTimer(state.mockRemainingSec);
        if (state.mockRemainingSec <= 0) {
          stopMockTimer();
          showToast('Time is up! Submitting your answers automatically.', 'info');
          const form = document.getElementById('active-mock-form');
          if (form) form.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      }, 1000);
    } catch (err) {
      if (err.status === 401) {
        state.pendingAction = { type: 'mock_start', testType: type };
        window.openAuthModal('login', err.message);
      } else if (mount) {
        mount.innerHTML = `<div class="py-12 text-center text-sm text-rose-600">${escapeHtml(err.message)}</div>`;
      }
    }
  };

  function renderActiveMockRunner(test) {
    const mount = document.getElementById('mock-test-mount');
    if (!mount) return;

    const isWriting = test.test_type === 'writing';
    const questionsHtml = !isWriting
      ? test.questions
          .map(
            (q, idx) => `
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-azure-600">${escapeHtml(q.section_label)}</span>
              <span class="px-2 py-0.5 rounded-full bg-ice border border-coolborder text-[10px] font-semibold text-slatecopy">${escapeHtml(q.skill_tag)}</span>
            </div>
            <p class="font-display font-bold text-sm sm:text-base text-cobalt-950">${idx + 1}. ${escapeHtml(q.prompt)}</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${q.options
                .map(
                  (opt) => `
                <label class="flex items-center gap-2.5 p-3 rounded-xl border border-coolborder bg-ice/60 hover:bg-azure-50 hover:border-azure-400 cursor-pointer text-xs sm:text-sm text-cobalt-900 font-medium transition-colors">
                  <input type="radio" name="q-${q.id}" value="${escapeHtml(opt)}" class="accent-azure-600 w-4 h-4 shrink-0" />
                  <span>${escapeHtml(opt)}</span>
                </label>`
                )
                .join('')}
            </div>
          </div>`
          )
          .join('')
      : `
        <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
          <div class="flex items-center justify-between gap-3">
            <label for="mock-writing-area" class="font-display font-bold text-sm text-cobalt-950">Write Your Essay Below</label>
            <span id="mock-word-counter" class="px-3 py-1 rounded-full bg-azure-50 text-azure-600 font-display font-bold text-xs">0 words (target: 250+)</span>
          </div>
          <textarea id="mock-writing-area" rows="13" oninput="updateWritingWordCount()" required placeholder="Start typing your structured IELTS Task 2 response here (Introduction, Body 1, Body 2, Conclusion)..." class="w-full rounded-2xl border border-coolborder bg-ice/40 p-4 text-sm leading-relaxed focus:bg-white focus:border-azure-500 focus:outline-none"></textarea>
        </div>
      `;

    mount.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-5">
        <!-- Sticky Test Header -->
        <div class="bg-cobalt-950 text-white rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-cool-lg">
          <div>
            <p class="font-display text-[10px] font-bold uppercase tracking-widest text-azure-400">Active Mock Test</p>
            <h1 class="font-display font-extrabold text-xl">${escapeHtml(test.title)}</h1>
          </div>
          <div class="flex items-center gap-3">
            <div class="px-4 py-2 rounded-2xl bg-white/10 border border-white/15 font-display font-extrabold text-lg tracking-wider" id="mock-timer-readout">${formatTimer(state.mockRemainingSec)}</div>
            <button type="button" onclick="openMockTestPage('instructions')" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">Exit</button>
          </div>
        </div>

        <!-- Prompt / Transcript / Passage -->
        <div class="bg-white rounded-3xl border border-azure-200 p-6 shadow-cool-sm space-y-2.5">
          <p class="font-display font-bold text-xs uppercase tracking-wider text-tealbrand">${escapeHtml(test.context_title)}</p>
          <p class="text-sm text-cobalt-950 leading-relaxed whitespace-pre-line">${escapeHtml(test.context_text)}</p>
        </div>

        <form id="active-mock-form" onsubmit="submitActiveMockTest(event)" class="space-y-4">
          ${questionsHtml}
          <div id="mock-submit-error" class="hidden p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"></div>
          <div class="flex flex-col sm:flex-row gap-3 pt-2">
            <button type="submit" id="mock-submit-btn" class="btn-azure flex-1 py-4 px-6 rounded-2xl font-display font-extrabold text-sm">
              Submit Answers &amp; View Score &rarr;
            </button>
          </div>
        </form>
      </div>
    `;
  }

  window.updateWritingWordCount = function () {
    const area = document.getElementById('mock-writing-area');
    const counter = document.getElementById('mock-word-counter');
    if (!area || !counter) return;
    const wc = area.value.trim().split(/\s+/).filter(Boolean).length;
    counter.textContent = `${wc} word${wc === 1 ? '' : 's'} (target: 250+)`;
    counter.className = wc >= 250
      ? 'px-3 py-1 rounded-full bg-emeraldbrand-50 text-emeraldbrand-600 font-display font-bold text-xs'
      : 'px-3 py-1 rounded-full bg-azure-50 text-azure-600 font-display font-bold text-xs';
  };

  window.submitActiveMockTest = async function (event) {
    event.preventDefault();
    const test = state.activeMockTest;
    if (!test) return;

    const errBox = document.getElementById('mock-submit-error');
    const submitBtn = document.getElementById('mock-submit-btn');
    if (errBox) errBox.classList.add('hidden');

    const elapsedSec = state.mockStartedAt ? Math.round((Date.now() - state.mockStartedAt) / 1000) : 0;
    let payload = { duration_seconds: elapsedSec };

    if (test.test_type === 'writing') {
      payload.writing_response = document.getElementById('mock-writing-area')?.value.trim() || '';
    } else {
      const answers = {};
      (test.questions || []).forEach((q) => {
        const checked = document.querySelector(`input[name="q-${q.id}"]:checked`);
        if (checked) answers[q.id] = checked.value;
      });
      payload.answers = answers;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Scoring & Saving...';
    }

    try {
      const data = await apiRequest(`/mock-tests/${encodeURIComponent(test.test_type)}/submit`, {
        method: 'POST',
        body: payload
      });
      stopMockTimer();
      state.lastMockResult = data.result;
      showToast(data.message || 'Saved to Student Dashboard!', 'success');
      renderMockResult(data.result);
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Answers & View Score →';
      }
    }
  };

  function renderMockResult(result) {
    const mount = document.getElementById('mock-test-mount');
    if (!mount) return;
    const perf = result.performance || {};
    const breakdown = perf.skill_breakdown || [];
    const strengths = perf.strengths || [];
    const improvements = perf.improvements || [];
    const review = perf.review || [];

    mount.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-6">
        <!-- Result & Score Banner -->
        <div class="bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-emeraldbrand-600 text-white rounded-3xl p-6 sm:p-8 shadow-cool-lg">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="space-y-2">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-display font-bold uppercase tracking-wider">Saved to Student Dashboard &#10003;</span>
              <h1 class="font-display font-extrabold text-2xl sm:text-3xl">${escapeHtml(result.test_title)} — Result &amp; Score</h1>
              <p class="text-sm text-azure-100">${escapeHtml(perf.summary || '')}</p>
            </div>
            <div class="flex items-center gap-4 shrink-0">
              <div class="w-24 h-24 rounded-full bg-white text-cobalt-950 flex flex-col items-center justify-center shadow-lg">
                <span class="text-[10px] font-bold uppercase text-tealbrand">Est. Band</span>
                <span class="font-display font-extrabold text-3xl leading-none">${result.estimated_band}</span>
              </div>
              <div class="text-right">
                <p class="font-display font-extrabold text-2xl">${result.raw_score}/${result.max_score}</p>
                <p class="text-xs text-azure-100">${result.percentage}% Accuracy</p>
                <p class="text-[11px] text-emerald-200 mt-1">Time: ${formatTimer(result.duration_seconds || 0)}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Performance Analysis -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <h2 class="font-display font-extrabold text-base text-cobalt-950">Skill Performance Breakdown</h2>
            <div class="space-y-3">
              ${breakdown
                .map(
                  (b) => `
                <div class="space-y-1">
                  <div class="flex justify-between text-xs font-bold">
                    <span class="text-cobalt-900">${escapeHtml(b.skill)}</span>
                    <span class="text-azure-600">${b.score}/${b.max} (${b.pct}%)</span>
                  </div>
                  <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div class="h-full rounded-full ${b.pct >= 75 ? 'bg-emeraldbrand-500' : b.pct >= 50 ? 'bg-azure-500' : 'bg-amber-500'}" style="width:${b.pct}%"></div>
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <h2 class="font-display font-extrabold text-base text-cobalt-950">Performance Analysis</h2>
            <div>
              <p class="text-xs font-bold text-emeraldbrand-600 uppercase tracking-wider mb-1.5">Strengths</p>
              <ul class="space-y-1.5 text-xs text-cobalt-900">
                ${strengths.map((s) => `<li>&#10003; ${escapeHtml(s)}</li>`).join('')}
              </ul>
            </div>
            <div class="pt-3 border-t border-coolborder">
              <p class="text-xs font-bold text-amber-600 uppercase tracking-wider mb-1.5">Recommended Focus</p>
              <ul class="space-y-1.5 text-xs text-slatecopy">
                ${improvements.map((s) => `<li>&rarr; ${escapeHtml(s)}</li>`).join('')}
              </ul>
            </div>
          </div>
        </div>

        ${review.length
          ? `
        <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-extrabold text-base text-cobalt-950">Answer Key &amp; Explanations</h2>
          <div class="space-y-3">
            ${review
              .map(
                (r, idx) => `
              <div class="p-4 rounded-2xl border ${r.is_correct ? 'bg-emeraldbrand-50/40 border-emeraldbrand-500/25' : 'bg-rose-50/40 border-rose-200'} space-y-1.5 text-xs">
                <p class="font-bold text-cobalt-950">${idx + 1}. ${escapeHtml(r.prompt)}</p>
                <p>Your Answer: <span class="font-bold ${r.is_correct ? 'text-emeraldbrand-600' : 'text-rose-600'}">${escapeHtml(r.user_answer)}</span> &bull; Correct: <span class="font-bold text-cobalt-950">${escapeHtml(r.correct_answer)}</span></p>
                <p class="text-slatecopy">${escapeHtml(r.explanation)}</p>
              </div>`
              )
              .join('')}
          </div>
        </div>`
          : result.writing_response
          ? `
        <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-2">
          <h2 class="font-display font-extrabold text-base text-cobalt-950">Your Submitted Essay</h2>
          <p class="text-xs text-slatecopy whitespace-pre-line leading-relaxed bg-ice p-4 rounded-2xl border border-coolborder">${escapeHtml(result.writing_response)}</p>
        </div>`
          : ''}

        <div class="flex flex-col sm:flex-row gap-3">
          <button type="button" onclick="openStudentDashboard('mock-tests')" class="btn-azure flex-1 py-3.5 rounded-2xl font-display font-bold text-sm">
            View in Student Dashboard &rarr;
          </button>
          <button type="button" onclick="openMockTestPage('instructions')" class="flex-1 py-3.5 rounded-2xl bg-white border border-coolborder hover:border-azure-400 text-cobalt-950 font-display font-bold text-sm">
            Take Another Mock Test
          </button>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------------------------
   * STUDENT DASHBOARD (student-login.png)
   * Exact 4 tabs: My Courses, Free Mock Tests, My Profile, Learning Progress
   * ------------------------------------------------------------------------- */
  window.openStudentDashboard = async function (tab = 'courses') {
    if (!requireLoginThen({ type: 'dashboard', tab }, 'Login required to access your Student Dashboard, enrolled courses, and mock test history.')) {
      return;
    }
    state.currentDashboardTab = tab;
    showOnlyView('dashboard-view');
    highlightNav('');
    const mount = document.getElementById('dashboard-mount');
    if (mount) {
      mount.innerHTML = `<div class="py-16 text-center text-sm text-slatecopy">Loading your Student Dashboard...</div>`;
    }
    try {
      const data = await apiRequest('/dashboard');
      state.user = data.profile;
      updateAuthNavbar();
      renderStudentDashboard(data);
    } catch (err) {
      if (err.status === 401) {
        setAuthSession(null, null);
        state.pendingAction = { type: 'dashboard', tab };
        window.openAuthModal('login', err.message);
      } else if (mount) {
        mount.innerHTML = `<div class="py-12 text-center text-sm text-rose-600">${escapeHtml(err.message)}</div>`;
      }
    }
  };

  window.switchDashboardTab = function (tab) {
    state.currentDashboardTab = tab;
    window.openStudentDashboard(tab);
  };

  function renderStudentDashboard(data) {
    const mount = document.getElementById('dashboard-mount');
    if (!mount) return;
    const p = data.profile;
    const courses = data.enrolled_courses || [];
    const results = data.mock_test_results || [];
    const lp = data.learning_progress || {};
    const appts = data.appointments || [];
    const tab = state.currentDashboardTab || 'courses';

    const tabBtn = (key, label) => `
      <button type="button" onclick="switchDashboardTab('${key}')"
        class="px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold transition-colors ${tab === key ? 'bg-cobalt-950 text-white shadow-sm' : 'bg-white text-slatecopy border border-coolborder hover:border-azure-400'}">
        ${label}
      </button>`;

    let tabContent = '';
    if (tab === 'courses') {
      tabContent = courses.length
        ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            ${courses
              .map(
                (c) => `
              <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <span class="px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 text-[10px] font-bold">${escapeHtml(c.category)}</span>
                    <h3 class="font-display font-extrabold text-lg text-cobalt-950 mt-2">${escapeHtml(c.title)}</h3>
                    <p class="text-xs text-slatecopy mt-0.5">${escapeHtml(c.mentor_name)} &bull; ${escapeHtml(c.schedule)}</p>
                  </div>
                  <span class="font-display font-extrabold text-sm text-azure-600">${c.progress_percent}%</span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-azure-500 to-tealbrand" style="width:${c.progress_percent}%"></div>
                </div>
                <div class="flex flex-wrap justify-between gap-2 text-xs text-slatecopy">
                  <span>Lessons: <strong class="text-cobalt-950">${c.completed_lessons}/${c.total_lessons}</strong></span>
                  <span>Assignments: <strong class="text-cobalt-950">${c.submitted_assignments}/${c.total_assignments}</strong></span>
                </div>
                <p class="text-xs text-tealbrand font-semibold">Next: ${escapeHtml(c.next_lesson)}</p>
                <button type="button" onclick="openCourseWorkspace('${escapeHtml(c.slug)}', 'lessons')" class="btn-azure w-full py-2.5 rounded-xl font-display font-bold text-xs">
                  Open Lessons, Progress &amp; Assignments &rarr;
                </button>
              </div>`
              )
              .join('')}
          </div>`
        : `<div class="bg-white rounded-3xl border border-coolborder p-8 text-center space-y-4 shadow-cool-sm">
            <p class="font-display font-bold text-base text-cobalt-950">You haven't enrolled in any courses yet.</p>
            <p class="text-xs sm:text-sm text-slatecopy">Explore IELTS Standard, IELTS Premium, Spoken English, Kids' English, Advanced Writing, and Grammar &amp; Basic Writing.</p>
            <button type="button" onclick="openCoursesPage()" class="btn-azure px-6 py-3 rounded-2xl font-display font-bold text-sm">Browse All Courses &rarr;</button>
          </div>`;
    } else if (tab === 'mock-tests') {
      tabContent = `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs sm:text-sm text-slatecopy font-semibold">${results.length} saved mock test attempt(s)</p>
          <button type="button" onclick="openMockTestPage('instructions')" class="btn-azure px-4 py-2 rounded-xl font-display font-bold text-xs">+ Take New Free Mock Test</button>
        </div>
        ${results.length
          ? `<div class="space-y-3 mt-4">
              ${results
                .map(
                  (r) => `
                <div class="bg-white rounded-2xl border border-coolborder p-5 shadow-cool-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded-full bg-azure-50 text-azure-600 text-[10px] font-bold uppercase">${escapeHtml(r.test_type)}</span>
                      <span class="text-xs text-slatecopy">${formatDate(r.submitted_at)}</span>
                    </div>
                    <h3 class="font-display font-bold text-base text-cobalt-950">${escapeHtml(r.test_title)}</h3>
                    <p class="text-xs text-slatecopy">Score: <strong class="text-cobalt-950">${r.raw_score}/${r.max_score}</strong> (${r.percentage}%)</p>
                  </div>
                  <div class="flex items-center gap-3">
                    <div class="px-4 py-2 rounded-xl bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-center">
                      <p class="text-[10px] font-bold text-emeraldbrand-600 uppercase">Band</p>
                      <p class="font-display font-extrabold text-xl text-cobalt-950 leading-none">${r.estimated_band}</p>
                    </div>
                    <button type="button" onclick="viewSavedMockAttempt(${r.id})" class="px-4 py-2.5 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder text-cobalt-950 font-display font-bold text-xs">
                      Analysis &rarr;
                    </button>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
          : `<div class="bg-white rounded-3xl border border-coolborder p-8 text-center space-y-3 mt-4 shadow-cool-sm">
              <p class="font-display font-bold text-base text-cobalt-950">No mock tests submitted yet.</p>
              <p class="text-xs text-slatecopy">Complete a Listening, Reading, or Writing mock test and your score will be saved here automatically.</p>
            </div>`}
      `;
    } else if (tab === 'profile') {
      tabContent = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onsubmit="saveStudentProfile(event)" class="lg:col-span-7 bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4">
            <h2 class="font-display font-extrabold text-lg text-cobalt-950">My Profile</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Full Name</label>
                <input id="prof-name" type="text" required value="${escapeHtml(p.name)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Phone Number</label>
                <input id="prof-phone" type="tel" required value="${escapeHtml(p.phone)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Email (Login ID)</label>
                <input type="email" disabled value="${escapeHtml(p.email)}" class="w-full rounded-xl border border-coolborder bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500" />
              </div>
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Institution</label>
                <input id="prof-institution" type="text" value="${escapeHtml(p.institution)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Target Country</label>
                <input id="prof-country" type="text" placeholder="e.g. UK, Canada, USA" value="${escapeHtml(p.target_country)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Target Degree</label>
                <select id="prof-degree" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none">
                  ${['', 'Foundation', 'Bachelor', 'Masters', 'Diploma'].map((d) => `<option value="${d}" ${p.target_degree === d ? 'selected' : ''}>${d || 'Select degree...'}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-cobalt-950 mb-1">Target IELTS Band</label>
                <input id="prof-band" type="text" placeholder="e.g. 7.5" value="${escapeHtml(p.target_band)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
              </div>
            </div>
            <div class="flex flex-wrap gap-3 pt-2">
              <button type="submit" class="btn-azure px-6 py-2.5 rounded-xl font-display font-bold text-sm">Save Profile Changes</button>
              <button type="button" onclick="logoutStudent()" class="px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-display font-bold text-sm">Logout</button>
            </div>
          </form>

          <div class="lg:col-span-5 bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-3">
            <h2 class="font-display font-extrabold text-lg text-cobalt-950">My Appointments</h2>
            ${appts.length
              ? appts
                  .map(
                    (a) => `
                  <div class="p-3.5 rounded-2xl bg-ice/80 border border-coolborder text-xs space-y-1">
                    <div class="flex justify-between font-bold">
                      <span class="text-azure-600">${escapeHtml(a.ref_code)}</span>
                      <span class="capitalize text-emeraldbrand-600">${escapeHtml(a.status)}</span>
                    </div>
                    <p class="font-bold text-cobalt-950">${escapeHtml(a.course_or_service)}</p>
                    <p class="text-slatecopy">${escapeHtml(a.preferred_uni)} &bull; ${escapeHtml(a.preferred_time)}</p>
                  </div>`
                  )
                  .join('')
              : `<p class="text-xs text-slatecopy">No head office appointments booked under this account yet.</p>`}
          </div>
        </div>
      `;
    } else {
      // Learning Progress
      tabContent = `
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Enrolled Courses</p>
            <p class="font-display font-extrabold text-3xl text-cobalt-950 mt-1">${lp.enrolled_count || 0}</p>
          </div>
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Overall Course %</p>
            <p class="font-display font-extrabold text-3xl text-azure-600 mt-1">${lp.course_progress_percent || 0}%</p>
          </div>
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Average Mock Band</p>
            <p class="font-display font-extrabold text-3xl text-tealbrand mt-1">${lp.average_band ?? '—'}</p>
          </div>
          <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Best Mock Band</p>
            <p class="font-display font-extrabold text-3xl text-emeraldbrand-600 mt-1">${lp.best_band ?? '—'}</p>
          </div>
        </div>

        <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-4 mt-5">
          <h3 class="font-display font-extrabold text-base text-cobalt-950">IELTS Mock Test Skill Progress</h3>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${(lp.by_skill || [])
              .map(
                (s) => `
              <div class="p-4 rounded-2xl bg-ice/80 border border-coolborder space-y-2">
                <div class="flex items-center justify-between">
                  <p class="font-display font-bold text-sm text-cobalt-950 capitalize">${escapeHtml(s.test_type)}</p>
                  <span class="px-2 py-0.5 rounded-full bg-white border border-coolborder text-[10px] font-bold text-slatecopy">${s.attempts} attempt(s)</span>
                </div>
                <p class="font-display font-extrabold text-2xl text-azure-600">${s.best_band ? `Band ${s.best_band}` : 'Not attempted'}</p>
                <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-azure-500 to-emeraldbrand-500" style="width:${s.latest_pct || 0}%"></div>
                </div>
                <button type="button" onclick="handleStartFreeMockClick('${escapeHtml(s.test_type)}')" class="text-xs font-bold text-tealbrand hover:underline">Practice ${escapeHtml(s.test_type)} &rarr;</button>
              </div>`
              )
              .join('')}
          </div>
        </div>
      `;
    }

    mount.innerHTML = `
      <div class="bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-azure-600 text-white rounded-3xl p-6 sm:p-8 shadow-cool-lg">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center font-display font-extrabold text-2xl">${escapeHtml(p.name[0].toUpperCase())}</div>
            <div>
              <p class="text-[11px] font-display font-bold uppercase tracking-widest text-azure-200">Student Dashboard</p>
              <h1 class="font-display font-extrabold text-2xl sm:text-3xl">${escapeHtml(p.name)}</h1>
              <p class="text-xs text-azure-100">${escapeHtml(p.email)} &bull; Target Band ${escapeHtml(p.target_band || '7.0')}</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="openMockTestPage('instructions')" class="px-4 py-2.5 rounded-xl bg-white text-cobalt-950 font-display font-bold text-xs hover:bg-azure-50">Free Mock Test</button>
            <button type="button" onclick="openCoursesPage()" class="px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white font-display font-bold text-xs hover:bg-white/25">Browse Courses</button>
            <button type="button" onclick="logoutStudent()" class="px-4 py-2.5 rounded-xl bg-rose-500/85 text-white font-display font-bold text-xs hover:bg-rose-500">Logout</button>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 mt-6">
        ${tabBtn('courses', 'My Courses')}
        ${tabBtn('mock-tests', 'Free Mock Tests')}
        ${tabBtn('profile', 'My Profile')}
        ${tabBtn('progress', 'Learning Progress')}
      </div>

      <div class="mt-5">${tabContent}</div>
    `;
  }

  window.saveStudentProfile = async function (event) {
    event.preventDefault();
    try {
      const data = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: {
          name: document.getElementById('prof-name')?.value.trim(),
          phone: document.getElementById('prof-phone')?.value.trim(),
          institution: document.getElementById('prof-institution')?.value.trim(),
          target_country: document.getElementById('prof-country')?.value.trim(),
          target_degree: document.getElementById('prof-degree')?.value.trim(),
          target_band: document.getElementById('prof-band')?.value.trim()
        }
      });
      setAuthSession(state.token, data.user);
      showToast('Profile saved successfully!', 'success');
      window.openStudentDashboard('profile');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  window.viewSavedMockAttempt = async function (attemptId) {
    showOnlyView('mock-test-view');
    const mount = document.getElementById('mock-test-mount');
    if (mount) mount.innerHTML = `<div class="py-16 text-center text-sm text-slatecopy">Loading saved analysis...</div>`;
    try {
      const data = await apiRequest(`/mock-tests/attempts/${attemptId}`);
      renderMockResult(data.attempt);
    } catch (err) {
      showToast(err.message, 'error');
      window.openStudentDashboard('mock-tests');
    }
  };

  window.logoutStudent = logoutStudent;

  /* -------------------------------------------------------------------------
   * INITIALIZE & WIRE EXISTING FORMS TO BACKEND
   * ------------------------------------------------------------------------- */
  async function hydratePublicData() {
    try {
      const data = await apiRequest('/public/home');
      if (window.EDU_DATA && data && Array.isArray(data.universities)) {
        window.EDU_DATA.countries = data.countries;
        window.EDU_DATA.services = data.services;
        window.EDU_DATA.ieltsSuccessList = data.ieltsSuccessList;
        window.EDU_DATA.visaSuccessList = data.visaSuccessList;
        window.EDU_DATA.mentors = data.mentors;
        window.EDU_DATA.studentReviews = data.studentReviews;
        window.EDU_DATA.universities = data.universities;

        if (typeof window.renderMarquee === 'function') window.renderMarquee();
        if (typeof window.renderIelts === 'function') window.renderIelts();
        if (typeof window.renderVisa === 'function') window.renderVisa();
        if (typeof window.renderMentors === 'function') window.renderMentors();
        if (typeof window.renderFeaturedUnis === 'function') window.renderFeaturedUnis();
        if (typeof window.renderReviews === 'function') window.renderReviews();
      }
    } catch (_err) {
      // Gracefully retain inline fallback data if server is offline
    }
  }

  window.__handleFirebaseAuthState = async function (fbUser) {
    if (!fbUser) return;
    try {
      const idToken = await fbUser.getIdToken();
      const data = await apiRequest('/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      if (data && data.user && data.user.name) {
        state.avatarUrl = getSafeAvatarUrl(fbUser.photoURL || '');
        state.user = data.user;
        updateAuthNavbar();
      }
    } catch (_err) {
      // Ignore silently
    }
  };

  async function restoreSession() {
    if (typeof window.firebaseAuthReady === 'function') {
      const fbUser = await window.firebaseAuthReady();
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const data = await apiRequest('/auth/me', {
            headers: { Authorization: `Bearer ${idToken}` }
          });
          if (data && data.user && data.user.name) {
            state.avatarUrl = getSafeAvatarUrl(fbUser.photoURL || '');
            state.user = data.user;
            updateAuthNavbar();
            return;
          }
        } catch (_err) {
          // Fall through to JWT check
        }
      }
    }
    if (!state.token) {
      updateAuthNavbar();
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      if (data && data.user && data.user.name) {
        setAuthSession(state.token, data.user);
      } else {
        setAuthSession(null, null);
      }
    } catch (_err) {
      setAuthSession(null, null);
    }
  }

  function wireForms() {
    // Replace old mock auth handler
    const oldAuthForm = document.getElementById('auth-form');
    if (oldAuthForm) {
      const newAuthForm = oldAuthForm.cloneNode(true);
      oldAuthForm.parentNode.replaceChild(newAuthForm, oldAuthForm);
      newAuthForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('auth-submit-btn');
        const email = document.getElementById('auth-email')?.value.trim() || '';
        const password = document.getElementById('auth-password')?.value || '';
        const isSignup = state.authMode === 'signup';
        const body = isSignup
          ? {
              name: document.getElementById('auth-name')?.value.trim() || '',
              phone: document.getElementById('auth-phone')?.value.trim() || '',
              institution: document.getElementById('auth-institution')?.value.trim() || '',
              email,
              password
            }
          : { email, password };

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = isSignup ? 'Creating Account...' : 'Signing In...';
        }
        setAuthFeedback('');

        try {
          const data = await apiRequest(isSignup ? '/auth/signup' : '/auth/login', {
            method: 'POST',
            body
          });
          if (!data || !data.token || !data.user || !data.user.name) {
            throw new Error(
              'Invalid response from authentication server. Make sure the backend API is running and reachable at ' +
                API_BASE +
                '.'
            );
          }
          state.avatarUrl = '';
          setAuthSession(data.token, data.user);
          setAuthFeedback(data.message || 'Authentication successful!', false);
          showToast(`Welcome, ${data.user.name}!`, 'success');
          setTimeout(() => {
            window.closeAuthModal();
            executePendingAction();
          }, 420);
        } catch (err) {
          setAuthFeedback(err.message, true);
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = isSignup ? 'Create Account' : 'Login';
          }
        }
      });
    }

    // Replace old appointment handler with real backend persistence
    const oldApptForm = document.getElementById('assessment-form');
    if (oldApptForm) {
      const newApptForm = oldApptForm.cloneNode(true);
      oldApptForm.parentNode.replaceChild(newApptForm, oldApptForm);
      newApptForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('f-name')?.value.trim() || '';
        const phone = document.getElementById('f-phone')?.value.trim() || '';
        const uni = document.getElementById('f-uni')?.value.trim() || 'Not specified';
        const course = document.getElementById('f-course')?.value || 'General Consultation';
        const prefTime = document.getElementById('f-time')?.value || 'Anytime (3:00 PM – 9:00 PM)';
        const err = document.getElementById('form-error');
        const submitBtn = newApptForm.querySelector('button[type="submit"]');

        if (!name || phone.length < 7) {
          if (err) {
            err.textContent = 'Please enter your full name and a valid mobile number.';
            err.classList.remove('hidden');
          }
          return;
        }
        if (err) err.classList.add('hidden');
        if (submitBtn) submitBtn.disabled = true;

        try {
          const res = await apiRequest('/appointments', {
            method: 'POST',
            body: {
              name,
              phone,
              preferred_uni: uni,
              course_or_service: course,
              preferred_time: prefTime
            }
          });
          document.getElementById('confirm-ref-text').textContent = `Reference ID: ${res.ref_code}. Thank you ${name}, your request for ${course} (${uni}) at ${prefTime} has been saved to our system.`;
          document.getElementById('confirm-wa-link').href = res.whatsapp_url;
          document.getElementById('confirm-modal').classList.remove('hidden');
          newApptForm.reset();
          showToast(`Appointment saved! Ref: ${res.ref_code}`, 'success');
        } catch (apiErr) {
          if (err) {
            err.textContent = apiErr.message;
            err.classList.remove('hidden');
          }
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  const initApiClient = () => {
    wireForms();
    document.addEventListener('click', (e) => {
      const userMenu = document.getElementById('nav-user-menu');
      if (userMenu && !userMenu.contains(e.target)) {
        window.closeUserMenu();
      }
    });
    restoreSession();
    hydratePublicData();
  };

  if (typeof window.__onViewsReady === 'function') {
    window.__onViewsReady(initApiClient);
  } else {
    document.addEventListener('DOMContentLoaded', initApiClient);
  }
})();
