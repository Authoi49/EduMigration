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
    forgotMode: false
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

  function ensureForcePasswordChangeModal() {
    let modal = document.getElementById('force-change-pw-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'force-change-pw-modal';
      modal.className = 'fixed inset-0 z-[105] bg-cobalt-950/80 backdrop-blur-sm flex items-center justify-center p-4';
      modal.innerHTML = `
        <div class="bg-white rounded-3xl border border-coolborder shadow-cool-lg w-full max-w-md overflow-hidden">
          <div class="px-5 py-4 bg-cobalt-950 text-white">
            <p class="font-display text-[10px] font-bold uppercase tracking-widest text-azure-400">Security Action Required</p>
            <h3 class="font-display font-bold text-lg">Change Your Temporary Password</h3>
          </div>
          <form id="force-change-pw-form" class="p-5 space-y-3">
            <p class="text-xs text-slatecopy">You signed in with a temporary password. Please set a new password (at least 6 characters) before continuing.</p>
            <div id="force-change-pw-err" class="hidden text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl"></div>
            <input id="fcp-current" type="password" required placeholder="Temporary (Current) Password *" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            <input id="fcp-new" type="password" required minlength="6" placeholder="New Password (min 6 chars) *" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            <input id="fcp-confirm" type="password" required minlength="6" placeholder="Confirm New Password *" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            <button type="submit" id="fcp-submit" class="btn-azure w-full py-3 rounded-xl font-display font-bold text-sm">Update Password</button>
          </form>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#force-change-pw-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const cur = document.getElementById('fcp-current').value;
        const nextPw = document.getElementById('fcp-new').value;
        const conf = document.getElementById('fcp-confirm').value;
        const errEl = document.getElementById('force-change-pw-err');
        const btn = document.getElementById('fcp-submit');
        if (nextPw !== conf) {
          errEl.textContent = 'New passwords do not match.';
          errEl.classList.remove('hidden');
          return;
        }
        errEl.classList.add('hidden');
        btn.disabled = true;
        try {
          const data = await apiRequest('/auth/change-password', {
            method: 'POST',
            body: { current_password: cur, new_password: nextPw }
          });
          modal.remove();
          setAuthSession(state.token, data.user);
          showToast('Password updated! You are all set.', 'success');
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
        } finally {
          btn.disabled = false;
        }
      });
    }
  }

  function setAuthSession(token, user) {
    state.token = token || null;
    state.user = user || null;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    updateAuthNavbar();
    if (state.user && state.user.must_change_password) {
      ensureForcePasswordChangeModal();
    }
  }

  function logoutStudent() {
    stopMockTimer();
    state.activeMockTest = null;
    state.pendingAction = null;
    if (typeof window.firebaseSignOut === 'function') {
      window.firebaseSignOut();
    }
    setAuthSession(null, null);
    showToast('You have been logged out.', 'info');
    navigateTo('home');
  }

  function closeAccountMenu() {
    const menu = document.getElementById('nav-account-menu');
    const btn = document.getElementById('nav-auth-btn');
    if (menu) menu.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function toggleAccountMenu(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('nav-account-menu');
    const btn = document.getElementById('nav-auth-btn');
    if (!menu) return;
    const willOpen = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !willOpen);
    if (btn) btn.setAttribute('aria-expanded', String(willOpen));
  }

  window.toggleAccountMenu = toggleAccountMenu;
  window.closeAccountMenu = closeAccountMenu;

  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('nav-account-wrap');
    if (wrap && !wrap.contains(e.target)) {
      closeAccountMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAccountMenu();
  });

  function getInitials(name) {
    const parts = String(name || 'S').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return (parts[0] || 'S').slice(0, 2).toUpperCase();
  }

  function getTimeGreeting() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return {
        label: 'Good Morning',
        icon: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m8.66-9h-1M4.34 12h-1m15.07-6.07l-.7.7M6.34 17.66l-.7.7m12.72 0l-.7-.7M6.34 6.34l-.7-.7M12 7a5 5 0 100 10 5 5 0 000-10z"/></svg>'
      };
    }
    if (hour >= 12 && hour < 17) {
      return {
        label: 'Good Afternoon',
        icon: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m8.66-9h-1M4.34 12h-1m15.07-6.07l-.7.7M6.34 17.66l-.7.7m12.72 0l-.7-.7M6.34 6.34l-.7-.7M12 7a5 5 0 100 10 5 5 0 000-10z"/></svg>'
      };
    }
    if (hour >= 17 && hour < 21) {
      return {
        label: 'Good Evening',
        icon: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/></svg>'
      };
    }
    return {
      label: 'Good Night',
      icon: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/></svg>'
    };
  }

  function updateAuthNavbar() {
    const desktopAuthBtn = document.getElementById('nav-auth-btn');
    const mobileAuthBtn = document.getElementById('mob-auth-btn');
    const mobAccountMenu = document.getElementById('mob-account-menu');
    const isLoggedIn = Boolean(state.user && typeof state.user.name === 'string' && state.user.name.trim());

    if (isLoggedIn) {
      const fullName = state.user.name.trim();
      const initials = getInitials(fullName);
      const email = state.user.email || '';

      if (desktopAuthBtn) {
        desktopAuthBtn.className = 'px-4 py-2 rounded-full font-display font-bold text-xs sm:text-sm inline-flex items-center gap-2 bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-azure-600 text-white shadow-sm ring-1 ring-azure-300/40 hover:brightness-110 transition-all';
        desktopAuthBtn.innerHTML = `<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg><span>Dashboard</span>`;
        desktopAuthBtn.setAttribute('onclick', 'toggleAccountMenu(event)');
        desktopAuthBtn.setAttribute('aria-haspopup', 'menu');
        desktopAuthBtn.setAttribute('aria-expanded', 'false');
      }
      const navAccAvatar = document.getElementById('nav-account-avatar');
      const navAccName = document.getElementById('nav-account-name');
      const navAccEmail = document.getElementById('nav-account-email');
      if (navAccAvatar) navAccAvatar.textContent = initials;
      if (navAccName) navAccName.textContent = fullName;
      if (navAccEmail) navAccEmail.textContent = email;

      if (mobAccountMenu) mobAccountMenu.classList.remove('hidden');
      const mobAvatar = document.getElementById('mob-account-avatar');
      const mobName = document.getElementById('mob-account-name');
      const mobEmail = document.getElementById('mob-account-email');
      if (mobAvatar) mobAvatar.textContent = initials;
      if (mobName) mobName.textContent = fullName;
      if (mobEmail) mobEmail.textContent = email;
      if (mobileAuthBtn) mobileAuthBtn.classList.add('hidden');
    } else {
      closeAccountMenu();
      if (desktopAuthBtn) {
        const label = window.I18N && window.currentLang === 'bn' ? window.I18N.bn.cta_auth : 'Sign Up / Login';
        desktopAuthBtn.className = 'btn-azure px-4 py-2 rounded-full font-bn font-bold text-xs sm:text-sm inline-flex items-center gap-1.5';
        desktopAuthBtn.innerHTML = `<span data-i18n="cta_auth">${escapeHtml(label)}</span>`;
        desktopAuthBtn.setAttribute('onclick', "openAuthModal('login')");
        desktopAuthBtn.removeAttribute('aria-haspopup');
        desktopAuthBtn.removeAttribute('aria-expanded');
      }
      if (mobAccountMenu) mobAccountMenu.classList.add('hidden');
      if (mobileAuthBtn) {
        const label = window.I18N && window.currentLang === 'bn' ? window.I18N.bn.cta_auth : 'Sign Up / Login';
        mobileAuthBtn.textContent = label;
        mobileAuthBtn.setAttribute('onclick', "toggleMobileMenu(false); openAuthModal('login')");
        mobileAuthBtn.classList.remove('hidden');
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
      window.openStudentDashboard(sectionId || 'overview');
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

    if (authForm) authForm.classList.remove('hidden');
    if (forgotBox) forgotBox.classList.add('hidden');
    if (titleEl) titleEl.textContent = isSignup ? 'Create Student Account' : 'Student Login';
    if (submitEl) submitEl.textContent = isSignup ? 'Create Account' : 'Login';
    if (signupFields) signupFields.classList.toggle('hidden', !isSignup);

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
      await window.openStudentDashboard('overview');
      return;
    }
    if (action.type === 'dashboard') {
      await window.openStudentDashboard(action.tab || 'overview');
    } else if (action.type === 'enroll') {
      await performEnrollAndOpenWorkspace(action.slug);
    } else if (action.type === 'mock_instructions') {
      await window.openMockTestPage('instructions', action.testType);
    } else if (action.type === 'mock_start') {
      await window.startSelectedMockTest(action.testType);
    } else {
      await window.openStudentDashboard('overview');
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
      const { idToken } = await window.firebaseSignInWithGoogle();
      const data = await apiRequest('/auth/firebase', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` }
      });
      if (!data || !data.user || !data.user.name) {
        throw new Error('Unable to sync Google account with server.');
      }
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

  const COURSE_CATALOG_NAV = [
    { slug: 'ielts-standard', shortLabel: 'IELTS Standard' },
    { slug: 'ielts-premium', shortLabel: 'IELTS Premium' },
    { slug: 'spoken-english', shortLabel: 'Spoken English' },
    { slug: 'kids-english', shortLabel: "Kids' English" },
    { slug: 'advanced-writing', shortLabel: 'Advanced Writing' },
    { slug: 'grammar-basic-writing', shortLabel: 'Grammar & Writing' }
  ];

  const FEATURE_ICONS = {
    cap: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>`,
    check: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m8 12 2.5 2.5L16 9"/></svg>`,
    users: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    target: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>`,
    mic: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>`,
    pen: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    book: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    calendar: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`
  };

  const COURSE_PROFILES = {
    'ielts-standard': {
      targetBand: 'Band 6.5–7.5',
      format: 'Offline · Campus & CD Lab',
      headlineLead: '32 Classes & ',
      headlineAccent: '5 Mock Tests',
      headlineTail: ', Built for Your Target Band.',
      bestFor: 'Students with a clear IELTS goal who want structured 4-module classes, mock lab practice, and continuous support till exam day.',
      feeFooterLabel: 'SUPPORT TILL EXAM',
      feeFooterValue: 'Sun · Tue · Thu (5:00 PM – 6:30 PM)',
      highlights: [
        { icon: 'cap', value: '32', label: 'Total Classes', sub: 'All 4 IELTS Modules' },
        { icon: 'check', value: '2', label: 'Assessments', sub: 'Progress Checkpoints' },
        { icon: 'users', value: '2', label: 'Workshops', sub: 'Guided Skill Labs' },
        { icon: 'target', value: '5', label: 'Mock Tests', sub: 'CD Lab Exam Practice' }
      ],
      storyHeadingLead: 'IELTS Preparation ',
      storyHeadingAccent: 'With Full Focus',
      storyLines: [
        'Already comfortable with basic English, but unsure how to turn your knowledge into a Band 6.5–7.5 score?',
        'Preparing for your upcoming admission deadline and need real timed practice alongside mentor guidance?'
      ],
      storyCallout: 'Start your preparation with <strong>EduMigration IELTS Standard</strong> — combining <strong>32 total classes</strong>, <strong>2 assessments</strong>, <strong>2 workshops</strong>, <strong>5 full mock tests</strong>, and ongoing <strong>support till exam</strong>.',
      outcomes: [
        'Confidently manage timing across Listening, Reading, Writing, and Speaking.',
        'Write clear Task 1 overviews and well-organized Task 2 essays.',
        'Handle tricky question types like True/False/Not Given and Matching Headings.',
        'Build exam-day fluency through 5 timed mock tests and mentor feedback.'
      ],
      faqs: [
        { q: 'Who is this course designed for?', a: 'Students targeting Band 6.5–7.5 who want complete 4-module IELTS preparation with structured classes, assessments, and timed mock tests.' },
        { q: 'My English basics are weak. Can I join?', a: 'This course works best if you know basic English sentences and tenses. If you want to strengthen grammar first, start with Grammar & Basic Writing.' },
        { q: 'How many total classes are included?', a: 'You receive 32 structured total classes covering Listening, Reading, Writing, and Speaking thoroughly.' },
        { q: 'How many assessments and workshops are included?', a: 'IELTS Standard includes 2 progress assessments and 2 hands-on workshops to sharpen tricky exam skills.' },
        { q: 'Where do classes take place?', a: 'Classes are held at the EduMigration campus: Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura, with CD Mock Lab access.' },
        { q: 'How many mock tests will I get?', a: 'You receive 5 full-length Computer-Delivered (CD) Mock Tests simulating real exam timing and band scoring.' },
        { q: 'Will I get guidance after classes end?', a: 'Yes. Support till exam is included so you can keep clarifying doubts and sharpening your strategy right up to test day.' },
        { q: 'What is included in the BDT 14,500 fee?', a: '32 total classes, 2 assessments, 2 workshops, 5 mock tests, course assignments, study abroad profile advice, and support till exam.' }
      ],
      showMockLink: true,
      showIeltsCompare: true
    },
    'ielts-premium': {
      targetBand: 'Band 7.5–8.5',
      format: 'Offline · Small-Batch Intensive',
      headlineLead: '48 Classes & ',
      headlineAccent: '10 Mock Tests',
      headlineTail: ', Intensive Band 7.5+ Coaching.',
      bestFor: 'Ambitious applicants aiming for Band 7.5+ or top scholarships who want maximum classes, assessments, and full mock practice.',
      feeFooterLabel: 'SUPPORT TILL EXAM',
      feeFooterValue: 'Sat · Mon · Wed (6:30 PM – 8:30 PM)',
      highlights: [
        { icon: 'cap', value: '48', label: 'Total Classes', sub: 'Deep 4-Module Coverage' },
        { icon: 'check', value: '4', label: 'Assessments', sub: 'Diagnostic & Score Audits' },
        { icon: 'users', value: '2', label: 'Workshops', sub: 'High-Band Strategy Clinics' },
        { icon: 'target', value: '10', label: 'Mock Tests', sub: 'Full CD Lab Simulations' }
      ],
      storyHeadingLead: 'Push Higher Towards ',
      storyHeadingAccent: 'Band 7.5+ Results',
      storyLines: [
        'Aiming for competitive scholarships in the UK, Canada, USA, Australia, or Europe where every half-band counts?',
        'Retaking IELTS and need deeper practice, more assessments, and twice the full mock test exposure?'
      ],
      storyCallout: 'Step into <strong>EduMigration IELTS Premium</strong> — featuring <strong>48 total classes</strong>, <strong>4 assessments</strong>, <strong>2 workshops</strong>, <strong>10 full mock tests</strong>, and dedicated <strong>support till exam</strong>.',
      outcomes: [
        'Diagnose and fix recurring score-limiting errors across all 4 IELTS modules.',
        'Craft cohesive, high-range Task 1 reports and nuanced Task 2 arguments.',
        'Speak naturally in Part 3 discussions with stronger vocabulary and fluency.',
        'Peak under exam pressure through 10 full-length mock tests and 4 assessments.'
      ],
      faqs: [
        { q: 'Who should choose IELTS Premium?', a: 'Students targeting Band 7.5–8.5, competitive scholarships, or retakers who want maximum class hours and 10 full mock tests.' },
        { q: 'How is Premium different from Standard?', a: 'Premium upgrades you from 32 to 48 total classes, from 2 to 4 assessments, and from 5 to 10 full-length mock tests.' },
        { q: 'How many total classes are included?', a: 'You receive 48 intensive total classes covering strategy, practice drills, writing labs, and speaking simulations.' },
        { q: 'How many assessments and workshops do I get?', a: 'The course includes 4 full progress assessments and 2 focused workshops designed around high-band exam techniques.' },
        { q: 'Where are classes conducted?', a: 'At our EduMigration campus: Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura, with full CD Lab facilities.' },
        { q: 'How many mock tests are included?', a: 'You get 10 full-length mock tests under real timed conditions so exam day feels completely familiar.' },
        { q: 'Do I receive help until my actual exam date?', a: 'Yes. Support till exam is included with ongoing mentor guidance until you sit for your official IELTS test.' },
        { q: 'What is included in the BDT 18,500 fee?', a: '48 total classes, 4 assessments, 2 workshops, 10 mock tests, graded assignments, and continuous support till exam.' }
      ],
      showMockLink: true,
      showIeltsCompare: true
    },
    'spoken-english': {
      targetBand: 'Fluency Track',
      format: 'Offline · Interactive Speaking Labs',
      headlineLead: '36 Classes & ',
      headlineAccent: 'Daily Quizzes',
      headlineTail: ', Speak English Naturally.',
      bestFor: 'Learners who understand English but want to overcome hesitation and build fluent, confident speech for interviews, campus, and IELTS.',
      feeFooterLabel: 'ASSESSMENT & QUIZ',
      feeFooterValue: 'Sat · Mon · Wed (4:00 PM – 5:30 PM)',
      highlights: [
        { icon: 'mic', value: '36', label: 'Total Classes', sub: 'Fluency & Conversation' },
        { icon: 'users', value: '4', label: 'Workshops', sub: 'Pronunciation & Interviews' },
        { icon: 'check', value: 'Daily', label: 'Assessment', sub: 'Continuous Progress Check' },
        { icon: 'book', value: 'Daily', label: 'Quiz Practice', sub: 'Vocabulary & Accuracy' }
      ],
      storyHeadingLead: 'Turn Hesitation Into ',
      storyHeadingAccent: 'Confident Speaking',
      storyLines: [
        'Do you know the words in your head, but pause or freeze when you need to speak English out loud?',
        'Preparing for a university interview, visa interview, or IELTS Speaking and want steady daily practice?'
      ],
      storyCallout: 'Build real fluency with <strong>EduMigration Spoken English</strong> — <strong>36 total classes</strong>, <strong>4 practical workshops</strong>, and <strong>daily assessment and quiz</strong> to lock in steady progress.',
      outcomes: [
        'Speak smoothly without translating sentence by sentence in your head.',
        'Improve pronunciation clarity, natural stress, and spoken rhythm.',
        'Handle university, scholarship, and visa interview Q&A with structure.',
        'Measure daily improvement through consistent assessments and quizzes.'
      ],
      faqs: [
        { q: 'Who is Spoken English best for?', a: 'Students, job seekers, and study abroad applicants who want to overcome hesitation and speak English comfortably in real life.' },
        { q: 'Can beginners join this course?', a: 'Yes. It is designed for beginner to upper-intermediate speakers looking to build real-world fluency step by step.' },
        { q: 'How many total classes are included?', a: 'You receive 36 total classes focused on conversation, pronunciation, listening response, and spontaneous speaking.' },
        { q: 'How many workshops are included?', a: 'The course includes 4 practical workshops covering real-life speaking, presentations, and formal interview practice.' },
        { q: 'Where are classes held?', a: 'Classes run at the EduMigration campus: Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura.' },
        { q: 'How does Daily Assessment and Quiz work?', a: 'Every session reinforces new phrases and accuracy through daily quick assessments and quizzes so progress stays consistent.' },
        { q: 'Will this help with IELTS Speaking and visa interviews?', a: 'Yes. Role-plays and structured answer techniques prepare you directly for IELTS Speaking and embassy interviews.' },
        { q: 'What is included in the BDT 7,500 fee?', a: '36 total classes, 4 workshops, daily assessment and quiz, guided practice assignments, and mentor feedback.' }
      ],
      showMockLink: true,
      showIeltsCompare: true
    },
    'kids-english': {
      targetBand: 'Ages 6–13',
      format: 'Offline · Activity-Based Batches',
      headlineLead: '10 Weeks of ',
      headlineAccent: 'Joyful English',
      headlineTail: ', Built for Young Learners.',
      bestFor: 'School learners ages 6–13 who want stronger reading, phonics, vocabulary, and cheerful classroom speaking confidence.',
      feeFooterLabel: 'BATCH SCHEDULE',
      feeFooterValue: 'Fri · Sat (3:30 PM – 5:00 PM)',
      highlights: [
        { icon: 'calendar', value: '10 Wks', label: 'Program Length', sub: 'Interactive Batches' },
        { icon: 'book', value: '2', label: 'Core Modules', sub: 'Phonics to Speaking' },
        { icon: 'mic', value: 'Ages 6–13', label: 'Learner Group', sub: 'Supportive Environment' },
        { icon: 'users', value: 'Monthly', label: 'Parent Review', sub: 'Progress Snapshot' }
      ],
      storyHeadingLead: 'Make English ',
      storyHeadingAccent: 'Fun & Natural Early',
      storyLines: [
        'Want your child to enjoy reading and speaking English confidently instead of memorizing textbook rules?',
        'Looking for a warm, activity-based class where every young learner gets a turn to speak and shine?'
      ],
      storyCallout: 'Our <strong>EduMigration Kids’ English</strong> batch blends phonics, storytelling, speaking games, and simple writing over <strong>10 engaging weeks</strong> with <strong>monthly parent feedback</strong>.',
      outcomes: [
        'Read illustrated short stories aloud with clear phonics and pronunciation.',
        'Build complete sentences naturally during Show & Tell and role-play.',
        'Grow practical everyday vocabulary through visual storytelling games.',
        'Write neat 6–8 sentence paragraphs about hobbies and daily life.'
      ],
      faqs: [
        { q: 'What age group is this program for?', a: 'Designed specifically for young school learners between ages 6 and 13.' },
        { q: 'Is the class fun or lecture-heavy?', a: 'Every class is activity-based, combining stories, phonics games, role-play, and interactive speaking practice.' },
        { q: 'How long is the program?', a: 'The batch runs across 10 structured weeks on convenient weekend slots (Fri & Sat, 3:30 PM – 5:00 PM).' },
        { q: 'What skills will my child build?', a: 'Phonics, reading aloud, everyday vocabulary, spoken confidence, mini grammar, and short paragraph writing.' },
        { q: 'Where are classes held?', a: 'At our safe, welcoming campus: Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura.' },
        { q: 'How do parents track progress?', a: 'You receive a monthly parent progress snapshot and mentor feedback update on your child’s confidence and skills.' },
        { q: 'Are there small writing tasks?', a: 'Yes — simple, creative tasks like a hobby paragraph and short story retelling keep learning practical.' },
        { q: 'What is included in the BDT 6,500 fee?', a: '10 weeks of interactive classes, activity modules, speaking games, mini assignments, and monthly parent review.' }
      ],
      showMockLink: false,
      showIeltsCompare: false
    },
    'advanced-writing': {
      targetBand: 'Writing Intensive',
      format: 'Offline · Editing & SOP Lab',
      headlineLead: '18 Labs & ',
      headlineAccent: '8 Edited Essays',
      headlineTail: ', Elevate Your Academic Writing.',
      bestFor: 'IELTS candidates stuck at Band 6.0–6.5 in Writing or study abroad applicants crafting strong SOPs and scholarship essays.',
      feeFooterLabel: 'BATCH SCHEDULE',
      feeFooterValue: 'Sun · Tue · Thu (7:00 PM – 8:30 PM)',
      highlights: [
        { icon: 'pen', value: '18', label: 'Writing Labs', sub: 'Focused Practice Sessions' },
        { icon: 'check', value: '8', label: 'Edited Essays', sub: 'Line-by-Line Review' },
        { icon: 'calendar', value: '6 Wks', label: 'Program Length', sub: 'Intensive Track' },
        { icon: 'target', value: 'SOP', label: 'Clinic Included', sub: 'Admission & Scholarships' }
      ],
      storyHeadingLead: 'Write With Clarity, ',
      storyHeadingAccent: 'Depth & Band 8 Structure',
      storyLines: [
        'Stuck around Band 6.0–6.5 in IELTS Writing despite practicing essays on your own?',
        'Applying abroad soon and want your Statement of Purpose (SOP) to read sharp, personal, and committee-ready?'
      ],
      storyCallout: 'Join <strong>EduMigration Advanced Writing</strong> — <strong>18 focused writing labs</strong>, <strong>line-by-line editing on 8 essays</strong>, and a dedicated <strong>SOP & scholarship letter clinic</strong>.',
      outcomes: [
        'Plan sharp, on-topic Task 2 arguments in under 5 minutes.',
        'Replace repetitive linkers with cohesive, natural academic transitions.',
        'Draft a compelling SOP tailored to your target university and degree.',
        'Compare Band 6.0 vs Band 8.0 samples and edit your own weak spots.'
      ],
      faqs: [
        { q: 'Who is Advanced Writing made for?', a: 'Upper-intermediate and advanced students stuck at Band 6.0–6.5 in Writing or preparing university SOPs and scholarship essays.' },
        { q: 'Do I get individual essay corrections?', a: 'Yes — you receive line-by-line editing feedback on 8 essays and academic reports throughout the course.' },
        { q: 'How many sessions are included?', a: 'The intensive runs for 6 weeks with 18 dedicated writing labs (Sun, Tue, Thu — 7:00 PM to 8:30 PM).' },
        { q: 'Does this cover Statement of Purpose (SOP)?', a: 'Yes. A dedicated SOP and scholarship letter clinic helps you structure and polish your first complete draft.' },
        { q: 'Where do labs take place?', a: 'At the EduMigration campus: Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura.' },
        { q: 'How is this different from Grammar & Basic Writing?', a: 'Grammar & Basic Writing builds sentence accuracy from scratch, while Advanced Writing focuses on high-band essays and SOPs.' },
        { q: 'Will we review real high-band samples?', a: 'Yes — side-by-side Band 6.0 vs Band 8.0 comparisons show exactly what raises coherence, tone, and lexical scores.' },
        { q: 'What is included in the BDT 9,000 fee?', a: '18 writing labs, line-by-line editing on 8 essays, SOP clinic, graded assignments, and Band 6 vs 8 walkthroughs.' }
      ],
      showMockLink: true,
      showIeltsCompare: false
    },
    'grammar-basic-writing': {
      targetBand: 'Foundation Track',
      format: 'Offline · Guided Practice Batches',
      headlineLead: '18 Lessons & ',
      headlineAccent: 'Weekly Drills',
      headlineTail: ', Master Strong Foundations.',
      bestFor: 'Beginners and pre-IELTS learners who want reliable tenses, sentence structure, and error-free paragraph writing.',
      feeFooterLabel: 'BATCH SCHEDULE',
      feeFooterValue: 'Sun · Tue · Thu (3:30 PM – 5:00 PM)',
      highlights: [
        { icon: 'book', value: '18', label: 'Guided Lessons', sub: 'Practical Grammar Focus' },
        { icon: 'calendar', value: '6 Wks', label: 'Program Length', sub: 'Structured Launchpad' },
        { icon: 'check', value: 'Weekly', label: 'Error Drills', sub: 'Fix Common Mistakes' },
        { icon: 'cap', value: 'IELTS', label: 'Ready Pathway', sub: 'Direct Next Step' }
      ],
      storyHeadingLead: 'Fix Grammar Once, ',
      storyHeadingAccent: 'Write With Confidence',
      storyLines: [
        'Want to join IELTS or Spoken English soon, but keep hesitating over tenses, articles, and sentence accuracy?',
        'Tired of memorizing abstract grammar rules that never show up cleanly when you actually write?'
      ],
      storyCallout: 'Start clean with <strong>EduMigration Grammar &amp; Basic Writing</strong> — <strong>18 visual, practical lessons</strong>, <strong>weekly error-correction drills</strong>, and a direct readiness pathway into <strong>IELTS Standard</strong>.',
      outcomes: [
        'Write grammatically correct simple, compound, and complex sentences.',
        'Master subject-verb agreement, core tenses, articles, and prepositions.',
        'Structure clear 120+ word opinion paragraphs with logical flow.',
        'Transition smoothly into IELTS Standard or Spoken English batches.'
      ],
      faqs: [
        { q: 'Who is this course built for?', a: 'Beginners to intermediate learners who want accurate sentence building and paragraph writing before starting IELTS.' },
        { q: 'Will it be boring rule memorization?', a: 'No. Every concept is taught visually and applied straight into writing clean, accurate real-world sentences.' },
        { q: 'How many lessons are included?', a: 'You get 18 guided lessons spread across 6 structured weeks (Sun, Tue, Thu — 3:30 PM to 5:00 PM).' },
        { q: 'What mistakes does this help eliminate?', a: 'Subject-verb agreement slips, tense confusion, missing articles, preposition errors, and choppy sentences.' },
        { q: 'Where are classes held?', a: 'At our EduMigration campus: Rokeya Villa, Rezaul Baki Road, Jaleswaritola, Bogura.' },
        { q: 'Can I move to IELTS Standard right after?', a: 'Yes — this course acts as a direct readiness launchpad for our IELTS Standard and Spoken English batches.' },
        { q: 'Are there practice assignments?', a: 'Yes. You will complete error-correction sheets and a structured 120+ word opinion paragraph with mentor feedback.' },
        { q: 'What is included in the BDT 5,500 fee?', a: '18 guided lessons, weekly error-correction drills, paragraph writing guidance, assignments, and IELTS readiness support.' }
      ],
      showMockLink: false,
      showIeltsCompare: false
    }
  };

  function getCourseProfile(slug) {
    return COURSE_PROFILES[slug] || {
      targetBand: 'Structured Program',
      format: 'Offline · Campus & Lab',
      headlineLead: '',
      headlineAccent: 'Structured Learning',
      headlineTail: ' for Real Progress.',
      bestFor: 'Students seeking guided, practical English improvement with experienced mentors.',
      feeFooterLabel: 'SUPPORT INCLUDED',
      feeFooterValue: 'EduMigration Campus, Bogura',
      highlights: [],
      storyHeadingLead: 'Focused Preparation ',
      storyHeadingAccent: 'Made Simple',
      storyLines: ['Looking for clear guidance and practical practice instead of guesswork?'],
      storyCallout: 'Build steady confidence with structured lessons, assignments, and dedicated mentor support.',
      outcomes: ['Build measurable confidence through structured lessons and assignments.'],
      faqs: [],
      showMockLink: true,
      showIeltsCompare: false
    };
  }

  function courseFacts(c) {
    return [
      ['cap', c.total_classes, 'Total Classes'],
      ['check', c.assessments_info, 'Assessments'],
      ['users', c.workshops_info, 'Workshops'],
      ['target', c.mock_tests_info, 'Mock Tests']
    ].filter((x) => x[1]).map(([icon, value, label]) => ({ icon, value, label, sub: '' }));
  }

  // Once details are entered in /admin, the old built-in numbers are no longer shown.
  function hasCourseDetails(c) {
    return courseFacts(c).length > 0 || (c.extra_features || []).length > 0;
  }

  function courseText(c, key) {
    const bn = typeof currentLang !== 'undefined' && currentLang === 'bn';
    return (bn && c[`${key}_bn`]) || c[key] || '';
  }

  window.bookCourse = function (slug) {
    const c = (state.coursesCache || []).find((x) => x.slug === slug) || state.currentCourseData;
    window.navigateTo('home', 'apply');
    selectCourseForApply('', c && c.title);
  };

  function formatTaka(feeBdt, fallbackLabel) {
    const num = Number(feeBdt);
    if (!Number.isFinite(num) || num <= 0) return fallbackLabel || 'Contact Us';
    return '৳' + num.toLocaleString('en-US');
  }

  function renderCourseSwitcher(activeSlug) {
    const switcher = document.getElementById('course-detail-switcher');
    if (!switcher) return;
    switcher.innerHTML = COURSE_CATALOG_NAV.map((item) => {
      const isActive = item.slug === activeSlug;
      return `
        <button type="button" onclick="openCourseDetail('${item.slug}')"
          class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isActive
              ? 'bg-cobalt-950 text-white shadow-sm'
              : 'text-slatecopy hover:text-cobalt-950 hover:bg-ice'
          }" ${isActive ? 'aria-current="page"' : ''}>
          ${escapeHtml(item.shortLabel)}
        </button>`;
    }).join('');
  }

  window.toggleCourseModule = function (moduleIdx) {
    const panel = document.getElementById(`course-module-panel-${moduleIdx}`);
    const btn = document.getElementById(`course-module-trigger-${moduleIdx}`);
    const icon = document.getElementById(`course-module-chevron-${moduleIdx}`);
    if (!panel || !btn) return;
    const isHidden = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !isHidden);
    btn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
    if (icon) icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
  };

  window.toggleAllCourseModules = function (totalModules) {
    const toggleBtn = document.getElementById('course-modules-toggle-all');
    let anyClosed = false;
    for (let i = 0; i < totalModules; i++) {
      const panel = document.getElementById(`course-module-panel-${i}`);
      if (panel && panel.classList.contains('hidden')) {
        anyClosed = true;
        break;
      }
    }
    for (let i = 0; i < totalModules; i++) {
      const panel = document.getElementById(`course-module-panel-${i}`);
      const btn = document.getElementById(`course-module-trigger-${i}`);
      const icon = document.getElementById(`course-module-chevron-${i}`);
      if (!panel || !btn) continue;
      panel.classList.toggle('hidden', !anyClosed);
      btn.setAttribute('aria-expanded', anyClosed ? 'true' : 'false');
      if (icon) icon.style.transform = anyClosed ? 'rotate(180deg)' : 'rotate(0deg)';
    }
    if (toggleBtn) toggleBtn.textContent = anyClosed ? 'Collapse all' : 'Expand all';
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
        const profile = getCourseProfile(c.slug);
        const takaPrice = formatTaka(c.fee_bdt, c.price_label);
        return `
        <article class="bg-white rounded-2xl border border-coolborder hover:border-azure-400 shadow-cool-sm p-6 flex flex-col justify-between gap-5 transition-all">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-3">
              <p class="text-xs font-medium text-slatecopy truncate">${escapeHtml(c.category)} <span aria-hidden="true">·</span> ${escapeHtml(profile.targetBand)}</p>
              ${enrolled
                ? `<span class="text-xs font-semibold text-emeraldbrand-600 whitespace-nowrap shrink-0 tabular-nums">Enrolled · ${pct}%</span>`
                : `<span class="font-display font-extrabold text-base text-cobalt-950 whitespace-nowrap shrink-0 tabular-nums">${escapeHtml(takaPrice)}</span>`}
            </div>
            <div>
              <h3 class="font-display font-bold text-xl text-cobalt-950 leading-snug">${escapeHtml(courseText(c, 'title'))}</h3>
              <p class="text-xs text-tealbrand font-semibold mt-1">${[hasCourseDetails(c) ? '' : c.duration, c.level].filter(Boolean).map(escapeHtml).join(' · ')}</p>
            </div>
            <p class="text-sm text-slatecopy leading-relaxed">${escapeHtml(courseText(c, 'short_desc'))}</p>
            <div class="pt-2 border-t border-coolborder/80 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slatecopy tabular-nums">
              ${courseFacts(c).map((x) => `<span>${escapeHtml(x.value)} ${x.label}</span>`).concat((c.extra_features || []).map((x) => `<span>${escapeHtml(x)}</span>`)).join('<span aria-hidden="true">·</span>')}
            </div>
          </div>
          <div class="flex items-center gap-2.5 pt-1">
            <button type="button" onclick="openCourseDetail('${escapeHtml(c.slug)}')" class="flex-1 py-2.5 px-4 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder hover:border-azure-400 text-cobalt-950 font-display font-semibold text-xs transition-colors whitespace-nowrap">
              View Details
            </button>
            <button type="button" onclick="${enrolled || c.online_enrollment ? 'enrollOrAccessCourse' : 'bookCourse'}('${escapeHtml(c.slug)}')" class="btn-azure py-2.5 px-4 rounded-xl font-display font-semibold text-xs shrink-0 whitespace-nowrap">
              ${enrolled ? 'Continue' : c.online_enrollment ? 'Enroll Now' : 'Book Appointment'}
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
    renderCourseSwitcher(slug);
    const mount = document.getElementById('course-detail-mount');
    if (mount) {
      mount.innerHTML = `<div class="bg-white rounded-3xl border border-coolborder py-16 text-center text-sm text-slatecopy">Loading course details...</div>`;
    }
    try {
      const data = await apiRequest(`/courses/${encodeURIComponent(slug)}`);
      state.currentCourseData = data.course;
      renderCourseDetail(data.course);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (mount) {
        mount.innerHTML = `<div class="bg-white rounded-3xl border border-rose-200 py-12 px-6 text-center text-sm text-rose-700">${escapeHtml(err.message)}</div>`;
      }
    }
  };

  function renderCourseDetail(c) {
    const mount = document.getElementById('course-detail-mount');
    if (!mount) return;
    renderCourseSwitcher(c.slug);

    const enrolled = c.enrollment?.is_enrolled;
    const pct = c.enrollment?.progress_percent || 0;
    const details = hasCourseDetails(c);
    const base = getCourseProfile(c.slug);
    const profile = details
      ? { ...getCourseProfile(''), targetBand: base.targetBand, format: base.format, highlights: courseFacts(c), feeFooterValue: c.schedule || 'EduMigration Campus, Bogura' }
      : base;
    const showContent = c.online_enrollment || enrolled;
    const takaPrice = formatTaka(c.fee_bdt, c.price_label);
    const mentor = c.mentor || {
      name: 'Senior Mentor',
      role: 'EduMigration Instructor',
      specialty: 'IELTS & Study Abroad',
      experience: 'Experienced faculty',
      bio: 'Dedicated to guiding students step-by-step.',
      initials: 'EM',
      avatar_color: '#128BFF'
    };

    const modules = c.modules || [];
    const totalMinutes = modules.reduce(
      (sum, m) => sum + (m.lessons || []).reduce((ls, l) => ls + Number(l.duration_min || 0), 0),
      0
    );
    const totalHoursLabel = totalMinutes >= 60
      ? `${(totalMinutes / 60).toFixed(totalMinutes % 60 === 0 ? 0 : 1)} hrs guided content`
      : `${totalMinutes} min guided content`;

    const highlightsHtml = (profile.highlights || [])
      .map(
        (h) => `
        <div class="bg-white text-cobalt-950 rounded-2xl p-5 shadow-md flex flex-col gap-3">
          <div class="w-10 h-10 rounded-xl bg-azure-50 text-azure-600 flex items-center justify-center shrink-0">
            ${FEATURE_ICONS[h.icon] || FEATURE_ICONS.check}
          </div>
          <div>
            <p class="font-display font-extrabold text-3xl text-cobalt-950 tabular-nums leading-none">${escapeHtml(h.value)}</p>
            <p class="text-sm text-slatecopy font-medium mt-1.5">${escapeHtml(h.label)}</p>
            <p class="text-xs font-semibold text-azure-600 mt-0.5">${escapeHtml(h.sub)}</p>
          </div>
        </div>`
      )
      .join('');

    const storyLinesHtml = (profile.storyLines || [])
      .map((line) => `<p class="text-sm sm:text-[15px] text-slatecopy leading-relaxed">${escapeHtml(line)}</p>`)
      .join('');

    const outcomesHtml = (profile.outcomes || [])
      .map(
        (item) => `
        <li class="flex items-start gap-2.5 text-sm text-cobalt-900 leading-relaxed">
          <svg class="w-4 h-4 text-emeraldbrand-600 shrink-0 mt-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
          <span>${escapeHtml(item)}</span>
        </li>`
      )
      .join('');

    const modulesHtml = modules
      .map((m, idx) => {
        const isOpen = idx === 0;
        const lessonCount = (m.lessons || []).length;
        const modMins = (m.lessons || []).reduce((acc, l) => acc + Number(l.duration_min || 0), 0);
        return `
        <div class="border-b border-coolborder last:border-b-0">
          <button type="button" id="course-module-trigger-${idx}" onclick="toggleCourseModule(${idx})"
            aria-expanded="${isOpen ? 'true' : 'false'}" aria-controls="course-module-panel-${idx}"
            class="w-full py-4 px-1 flex items-start justify-between gap-4 text-left hover:bg-ice/60 transition-colors rounded-lg">
            <div class="min-w-0">
              <p class="font-display font-bold text-sm sm:text-base text-cobalt-950">${escapeHtml(m.title)}</p>
              <p class="text-xs sm:text-sm text-slatecopy mt-1">${escapeHtml(m.description)}</p>
              <p class="text-xs text-slatecopy/90 mt-1.5 tabular-nums">${lessonCount} ${lessonCount === 1 ? 'lesson' : 'lessons'} <span aria-hidden="true">·</span> ${modMins} min</p>
            </div>
            <svg id="course-module-chevron-${idx}" class="w-4 h-4 text-slatecopy shrink-0 mt-1.5 transition-transform duration-200" style="transform: ${isOpen ? 'rotate(180deg)' : 'rotate(0deg)'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          <div id="course-module-panel-${idx}" class="${isOpen ? '' : 'hidden'} pb-4 pl-1 pr-1">
            <ul class="divide-y divide-coolborder/60 bg-ice/75 rounded-xl px-4">
              ${(m.lessons || [])
                .map(
                  (l) => `
                <li class="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div class="min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-[11px] font-semibold text-tealbrand capitalize">${escapeHtml(l.lesson_type)}</span>
                      <span class="text-slatecopy/60 text-xs" aria-hidden="true">·</span>
                      <span class="font-semibold text-sm text-cobalt-950">${escapeHtml(l.title)}</span>
                    </div>
                    ${l.summary ? `<p class="text-xs text-slatecopy leading-relaxed">${escapeHtml(l.summary)}</p>` : ''}
                  </div>
                  <span class="text-xs font-medium text-slatecopy shrink-0 tabular-nums sm:pt-0.5">${l.duration_min} min</span>
                </li>`
                )
                .join('')}
            </ul>
          </div>
        </div>`;
      })
      .join('');

    const assignments = c.assignments || [];
    const assignmentsHtml = assignments.length
      ? `
      <div class="bg-white rounded-3xl border border-coolborder p-6 sm:p-7 shadow-cool-sm space-y-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="font-display font-bold text-lg sm:text-xl text-cobalt-950">Assignments &amp; Milestones</h2>
          <span class="text-xs text-slatecopy tabular-nums">${assignments.length} graded ${assignments.length === 1 ? 'task' : 'tasks'}</span>
        </div>
        <div class="divide-y divide-coolborder">
          ${assignments
            .map(
              (a) => `
            <div class="py-4 first:pt-1 last:pb-1 space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="font-display font-semibold text-sm sm:text-base text-cobalt-950">${escapeHtml(a.title)}</h3>
                <span class="text-xs text-slatecopy tabular-nums">${escapeHtml(a.due_label)} <span aria-hidden="true">·</span> ${a.max_score} pts</span>
              </div>
              <p class="text-sm text-slatecopy leading-relaxed">${escapeHtml(a.instructions)}</p>
              ${a.submission ? `<p class="text-xs font-semibold text-emeraldbrand-600 pt-0.5">Submitted${a.submission.score != null ? ` · Score: ${a.submission.score}/${a.max_score}` : ''}</p>` : ''}
            </div>`
            )
            .join('')}
        </div>
      </div>`
      : '';

    const faqs = profile.faqs || [];
    const faqsHtml = faqs.length
      ? `
      <div class="space-y-4 pt-1">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="font-display font-extrabold text-xl sm:text-2xl text-cobalt-950">Frequently Asked Questions</h2>
          <p class="text-xs text-slatecopy">Everything about ${escapeHtml(c.title)}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${faqs
            .map(
              (f, idx) => `
            <article class="bg-white rounded-2xl border border-coolborder p-5 shadow-cool-sm flex items-start gap-3.5">
              <span class="w-8 h-8 rounded-lg bg-azure-50 text-azure-600 font-display font-bold text-sm flex items-center justify-center shrink-0 tabular-nums mt-0.5">${idx + 1}</span>
              <div class="min-w-0 space-y-1.5">
                <h3 class="font-display font-bold text-sm sm:text-[15px] text-cobalt-950 leading-snug">${escapeHtml(f.q)}</h3>
                <p class="text-xs sm:text-sm text-slatecopy leading-relaxed">${escapeHtml(f.a)}</p>
              </div>
            </article>`
            )
            .join('')}
        </div>
      </div>`
      : '';

    const sidebarItems = details
      ? courseFacts(c).map((x) => `${x.value} ${x.label}`).concat(c.extra_features || [])
      : c.benefits || [];
    const sidebarBenefitsHtml = sidebarItems
      .map(
        (b) => `
      <li class="flex items-start gap-2.5 text-sm text-cobalt-900">
        <span class="w-5 h-5 rounded-full bg-azure-50 text-azure-600 flex items-center justify-center shrink-0 mt-0.5">
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
        </span>
        <span class="tabular-nums leading-snug">${escapeHtml(b)}</span>
      </li>`
      )
      .join('');

    const comparisonRows = [
      { slug: 'ielts-standard', name: 'IELTS Standard', fee: '৳14,500', classes: '32', assessments: '2', workshops: '2', mocks: '5' },
      { slug: 'ielts-premium', name: 'IELTS Premium', fee: '৳18,500', classes: '48', assessments: '4', workshops: '2', mocks: '10' },
      { slug: 'spoken-english', name: 'Spoken English', fee: '৳7,500', classes: '36', assessments: 'Daily quiz', workshops: '4', mocks: '—' }
    ];

    const comparisonHtml = profile.showIeltsCompare
      ? `
      <div class="bg-white rounded-3xl border border-coolborder p-6 sm:p-7 shadow-cool-sm space-y-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="font-display font-bold text-lg sm:text-xl text-cobalt-950">Compare Core Programs</h2>
          <p class="text-xs text-slatecopy">Click any program to switch view</p>
        </div>
        <div class="overflow-x-auto -mx-2 px-2">
          <table class="w-full min-w-[540px] text-left border-collapse">
            <thead>
              <tr class="border-b border-coolborder text-xs font-semibold text-slatecopy">
                <th class="py-2.5 pr-4">Program</th>
                <th class="py-2.5 px-3 tabular-nums">Fee</th>
                <th class="py-2.5 px-3 tabular-nums">Classes</th>
                <th class="py-2.5 px-3 tabular-nums">Assessments</th>
                <th class="py-2.5 px-3 tabular-nums">Workshops</th>
                <th class="py-2.5 pl-3 tabular-nums">Mock Tests</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-coolborder/70 text-sm">
              ${comparisonRows
                .map((row) => {
                  const isCurrent = row.slug === c.slug;
                  return `
                  <tr onclick="openCourseDetail('${row.slug}')" class="cursor-pointer transition-colors ${isCurrent ? 'bg-azure-50/75' : 'hover:bg-ice'}">
                    <td class="py-3 pr-4 font-display font-semibold text-cobalt-950 whitespace-nowrap">
                      ${escapeHtml(row.name)}${isCurrent ? ' <span class="text-xs font-normal text-azure-600">(Current)</span>' : ''}
                    </td>
                    <td class="py-3 px-3 font-bold text-cobalt-950 tabular-nums whitespace-nowrap">${escapeHtml(row.fee)}</td>
                    <td class="py-3 px-3 text-slatecopy tabular-nums">${escapeHtml(row.classes)}</td>
                    <td class="py-3 px-3 text-slatecopy tabular-nums">${escapeHtml(row.assessments)}</td>
                    <td class="py-3 px-3 text-slatecopy tabular-nums">${escapeHtml(row.workshops)}</td>
                    <td class="py-3 pl-3 text-slatecopy tabular-nums">${escapeHtml(row.mocks)}</td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>`
      : '';

    mount.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
        <!-- LEFT COLUMN: Editorial Showcase, Story Card, Curriculum, Assignments, FAQ, Comparison -->
        <div class="lg:col-span-8 space-y-6">
          <div class="space-y-4">
            <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-cobalt-950 tracking-tight">${escapeHtml(courseText(c, 'title'))}</h1>

            <!-- Signature Dark Cobalt Dot-Grid Showcase Card -->
            <div class="course-showcase-card text-white rounded-3xl p-6 sm:p-8 lg:p-9 shadow-cool-lg space-y-6">
              <p class="text-xs sm:text-sm font-medium text-azure-100/95 tracking-wide">
                ${escapeHtml(c.category)} <span aria-hidden="true">·</span> ${escapeHtml(profile.format)} <span aria-hidden="true">·</span> ${escapeHtml(profile.targetBand)}
              </p>

              <h2 class="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.6rem] leading-[1.15] tracking-tight" style="text-wrap: balance;">
                ${escapeHtml(profile.headlineLead)}<span class="text-azure-200">${escapeHtml(profile.headlineAccent)}</span>${escapeHtml(profile.headlineTail)}
              </h2>

              <!-- Audience Callout Strip -->
              <div class="rounded-2xl bg-white/10 border border-white/15 px-4 sm:px-5 py-3.5 text-xs sm:text-sm text-white/95 leading-relaxed">
                <span class="font-bold text-white">Who it’s for:</span> ${escapeHtml(profile.bestFor)}
              </div>

              <!-- White Inside-Hero Feature Cards -->
              ${highlightsHtml ? `
              <div class="space-y-3 pt-1">
                <p class="text-xs font-semibold text-azure-100 tracking-wide">What’s inside this program</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  ${highlightsHtml}
                </div>
              </div>` : ''}

              <!-- Bottom Fee Strip -->
              <div class="pt-5 border-t border-white/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p class="text-xs font-semibold text-azure-200/90 tracking-wide">Course Fee</p>
                  <p class="font-display font-extrabold text-3xl sm:text-4xl text-white tabular-nums mt-1">${escapeHtml(takaPrice)}</p>
                  <p class="text-xs text-azure-100/85 mt-1 tabular-nums">${[details ? '' : c.duration, c.level].filter(Boolean).map(escapeHtml).join(' · ')}</p>
                </div>
                <div class="sm:text-right">
                  <p class="text-xs font-semibold text-azure-200/90 tracking-wide">${escapeHtml(profile.feeFooterLabel)}</p>
                  <p class="text-xs sm:text-sm font-semibold text-white mt-1 tabular-nums">${escapeHtml(profile.feeFooterValue)}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Editorial About This Course Story Card -->
          <div class="bg-white rounded-3xl border border-coolborder p-6 sm:p-8 shadow-cool-sm space-y-5">
            <p class="text-xs font-semibold text-slatecopy tracking-wide">About This Course</p>
            <h2 class="font-display font-extrabold text-2xl sm:text-3xl text-cobalt-950 leading-tight" style="text-wrap: balance;">
              ${escapeHtml(profile.storyHeadingLead)}<span class="text-azure-600">${escapeHtml(profile.storyHeadingAccent)}</span>
            </h2>
            <div class="space-y-2.5 max-w-[68ch]">
              ${storyLinesHtml}
            </div>
            <div class="rounded-2xl bg-azure-50/90 border border-azure-200/80 px-5 py-4 text-sm sm:text-[15px] text-cobalt-950 leading-relaxed">
              ${profile.storyCallout}
            </div>
            ${details && c.overview ? `<p class="text-sm text-slatecopy leading-relaxed">${escapeHtml(c.overview)}</p>` : ''}
            <div class="pt-4 border-t border-coolborder space-y-3">
              <h3 class="font-display font-bold text-base text-cobalt-950">What You’ll Achieve</h3>
              <ul class="grid grid-cols-1 sm:grid-cols-2 gap-3">${outcomesHtml}</ul>
            </div>
          </div>

          ${showContent && modules.length ? `
          <!-- Interactive Course Curriculum -->
          <div class="bg-white rounded-3xl border border-coolborder p-6 sm:p-7 shadow-cool-sm space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-coolborder">
              <div>
                <h2 class="font-display font-bold text-lg sm:text-xl text-cobalt-950">Course Curriculum</h2>
                <p class="text-xs sm:text-sm text-slatecopy mt-0.5 tabular-nums">${c.stats.modules} Modules <span aria-hidden="true">·</span> ${c.stats.lessons} Lessons <span aria-hidden="true">·</span> ${escapeHtml(totalHoursLabel)}</p>
              </div>
              ${modules.length > 1 ? `<button type="button" id="course-modules-toggle-all" onclick="toggleAllCourseModules(${modules.length})" class="text-xs font-semibold text-azure-600 hover:text-cobalt-950 transition-colors whitespace-nowrap">Expand all</button>` : ''}
            </div>
            <div>${modulesHtml}</div>
          </div>` : ''}

          <!-- Graded Assignments -->
          ${assignmentsHtml}

          <!-- 2-Column Numbered FAQ Grid (1–8) -->
          ${faqsHtml}

          <!-- Core Track Comparison -->
          ${comparisonHtml}
        </div>

        <!-- RIGHT STICKY SIDEBAR: Pricing, Inclusions, Enroll CTA, Advisor Box, Mentor -->
        <aside class="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div class="bg-white rounded-3xl border border-coolborder p-6 sm:p-7 shadow-cool-lg space-y-6">
            <!-- Price Header -->
            <div class="text-center pb-5 border-b border-coolborder space-y-2">
              <p class="font-display font-extrabold text-4xl text-cobalt-950 tabular-nums">${escapeHtml(takaPrice)}</p>
              <p class="text-sm text-slatecopy leading-snug">
                Secure your seat for <span class="font-bold text-cobalt-950">${escapeHtml(c.title)}</span> today!
              </p>
              ${enrolled ? `<p class="text-xs font-semibold text-emeraldbrand-600 tabular-nums pt-0.5">Enrolled · Progress ${pct}%</p>` : ''}
            </div>

            <!-- Inclusions Checklist -->
            <div class="space-y-3.5">
              <h2 class="font-display font-bold text-sm text-cobalt-950">This course includes:</h2>
              <ul class="space-y-3">${sidebarBenefitsHtml}</ul>
            </div>

            <!-- Primary Enroll CTA -->
            <div class="space-y-2.5 pt-1">
              <button type="button" onclick="${showContent ? 'enrollOrAccessCourse' : 'bookCourse'}('${escapeHtml(c.slug)}')" class="btn-azure w-full py-3.5 px-6 rounded-2xl font-display font-bold text-sm sm:text-base whitespace-nowrap">
                ${enrolled ? 'Open Course Dashboard →' : showContent ? 'Enroll Now →' : 'Book Appointment'}
              </button>
              ${profile.showMockLink ? `
              <button type="button" onclick="openMockTestPage('landing')" class="w-full py-2.5 px-4 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder text-cobalt-950 font-display font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap">
                Try Free Mock Test
              </button>` : ''}
            </div>

            <!-- Need Help Deciding Advisor Card -->
            <div class="rounded-2xl bg-azure-50/75 border border-azure-200/70 p-4 space-y-3.5">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-xl bg-cobalt-950 text-white flex items-center justify-center shrink-0">
                  <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
                </div>
                <div class="min-w-0">
                  <p class="font-display font-bold text-sm text-cobalt-950">Need help deciding?</p>
                  <p class="text-xs text-slatecopy leading-relaxed mt-0.5">Talk to our course advisors — we’ll answer all your questions.</p>
                </div>
              </div>
              <button type="button" onclick="selectCourseForApply('IELTS Training Center', '${escapeHtml(c.title)}')" class="w-full py-2.5 px-4 rounded-xl bg-cobalt-950 hover:bg-cobalt-800 text-white font-display font-bold text-xs sm:text-sm transition-colors whitespace-nowrap">
                Enquire About This Course &rarr;
              </button>
            </div>
          </div>

          <!-- Compact Lead Instructor Card -->
          ${c.mentor ? `
          <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm space-y-3.5">
            <h2 class="font-display font-bold text-base text-cobalt-950">Lead Instructor</h2>
            <div class="flex items-center gap-3.5">
              <div class="w-11 h-11 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0" style="background:${escapeHtml(mentor.avatar_color || '#128BFF')}">${escapeHtml(mentor.initials || 'EM')}</div>
              <div class="min-w-0">
                <p class="font-display font-bold text-sm text-cobalt-950 truncate">${escapeHtml(mentor.name)}</p>
                <p class="text-xs text-azure-600 font-medium">${escapeHtml(mentor.role)}</p>
              </div>
            </div>
            ${mentor.experience || mentor.specialty ? `
            <p class="text-xs text-tealbrand font-semibold">
              ${escapeHtml(mentor.experience || '')}${mentor.experience && mentor.specialty ? ' · ' : ''}${escapeHtml(mentor.specialty || '')}
            </p>` : ''}
            <p class="text-xs sm:text-sm text-slatecopy leading-relaxed">${escapeHtml(mentor.bio)}</p>
            <div class="pt-3 border-t border-coolborder text-xs text-slatecopy flex items-baseline justify-between gap-2">
              <span>Campus</span>
              <span class="font-medium text-cobalt-950 text-right">Jaleswaritola, Bogura</span>
            </div>
          </div>` : ''}
        </aside>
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
  window.openStudentDashboard = async function (tab = 'overview') {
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
    const p = data.profile || {};
    const courses = data.enrolled_courses || [];
    const results = data.mock_test_results || [];
    const lp = data.learning_progress || {};
    const appts = data.appointments || [];
    const tab = state.currentDashboardTab || 'overview';
    const initials = getInitials(p.name);
    const greeting = getTimeGreeting();
    const hasPhone = Boolean(p.phone && String(p.phone).trim());
    const hasGoal = Boolean(p.target_country && p.target_degree);

    const icons = {
      overview: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"/></svg>',
      courses: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>',
      mockTests: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>',
      progress: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>',
      appointments: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>',
      profile: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>',
      settings: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>',
      edit: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>',
      logout: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h5a2 2 0 012 2v1"/></svg>',
      mail: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>',
      phone: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/></svg>',
      shield: '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>',
      checkCircle: '<svg class="w-5 h-5 text-emeraldbrand-500 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/></svg>'
    };

    const navItem = (key, label, icon, count = null) => {
      const isActive = tab === key;
      return `
        <button type="button" onclick="switchDashboardTab('${key}')"
          class="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            isActive
              ? 'bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-cobalt-800 text-white shadow-sm'
              : 'text-slatecopy hover:bg-azure-50 hover:text-cobalt-950'
          }">
          <span class="flex items-center gap-3 min-w-0">
            <span class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isActive ? 'bg-white/15 text-white' : 'bg-azure-50 text-cobalt-800'
            }">${icon}</span>
            <span class="truncate">${label}</span>
          </span>
          ${
            count !== null
              ? `<span class="w-6 h-6 rounded-full text-[11px] font-display font-extrabold tabular-nums inline-flex items-center justify-center shrink-0 ${
                  isActive ? 'bg-white/20 text-white' : 'bg-azure-50 text-cobalt-900'
                }">${escapeHtml(count)}</span>`
              : ''
          }
        </button>`;
    };

    let mainContent = '';
    if (tab === 'overview') {
      const needsProfile = !hasPhone || !hasGoal;
      const noticeCard = needsProfile
        ? `
          <div class="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
            <div class="flex items-center gap-2 text-cobalt-950 font-display font-bold text-sm">
              <span class="text-cobalt-800">${icons.shield}</span>
              <span>Profile Details Recommended</span>
            </div>
            <div class="bg-white rounded-xl border border-amber-100 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-9 h-9 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">${icons.profile}</span>
                <div class="min-w-0">
                  <p class="text-sm font-bold text-cobalt-950 truncate">${escapeHtml(p.email)}</p>
                  <p class="text-xs font-semibold text-amber-600">${!hasPhone ? 'Add your phone number and study goal' : 'Add your target country and degree'}</p>
                </div>
              </div>
              <button type="button" onclick="switchDashboardTab('profile')" class="px-4 py-2 rounded-xl bg-cobalt-950 hover:bg-cobalt-900 text-white font-display font-bold text-xs shrink-0 transition-colors">
                Update Profile
              </button>
            </div>
          </div>`
        : !results.length
          ? `
            <div class="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
              <div class="flex items-center gap-2 text-cobalt-950 font-display font-bold text-sm">
                <span class="text-cobalt-800">${icons.shield}</span>
                <span>Start Your IELTS Baseline</span>
              </div>
              <div class="bg-white rounded-xl border border-amber-100 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">${icons.mockTests}</span>
                  <div class="min-w-0">
                    <p class="text-sm font-bold text-cobalt-950">No Mock Tests Completed Yet</p>
                    <p class="text-xs font-semibold text-amber-600">Take a free CD mock test to save your estimated band score.</p>
                  </div>
                </div>
                <button type="button" onclick="openMockTestPage('instructions')" class="px-4 py-2 rounded-xl bg-cobalt-950 hover:bg-cobalt-900 text-white font-display font-bold text-xs shrink-0 transition-colors">
                  Start Test
                </button>
              </div>
            </div>`
          : `
            <div class="bg-emeraldbrand-50/80 border border-emeraldbrand-500/25 rounded-2xl p-4 sm:p-5 space-y-3">
              <div class="flex items-center gap-2 text-cobalt-950 font-display font-bold text-sm">
                <span class="text-emeraldbrand-600">${icons.shield}</span>
                <span>Study Goal Active</span>
              </div>
              <div class="bg-white rounded-xl border border-emeraldbrand-500/15 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-emeraldbrand-50 text-emeraldbrand-600 flex items-center justify-center shrink-0">${icons.progress}</span>
                  <div class="min-w-0">
                    <p class="text-sm font-bold text-cobalt-950 truncate">${escapeHtml(p.target_country)} &bull; ${escapeHtml(p.target_degree)}</p>
                    <p class="text-xs font-semibold text-emeraldbrand-600">Target Band ${escapeHtml(p.target_band || '7.0')} &bull; Best Mock Band ${lp.best_band ?? '—'}</p>
                  </div>
                </div>
                <button type="button" onclick="switchDashboardTab('progress')" class="px-4 py-2 rounded-xl bg-cobalt-950 hover:bg-cobalt-900 text-white font-display font-bold text-xs shrink-0 transition-colors">
                  View Progress
                </button>
              </div>
            </div>`;

      mainContent = `
        <div class="bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm overflow-hidden">
          <div class="bg-gradient-to-r from-cobalt-950 via-cobalt-900 to-azure-600 px-6 pt-7 pb-14 text-center text-white">
            <div class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-azure-100">
              ${greeting.icon}
              <span>${greeting.label}</span>
            </div>
            <h1 class="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-1.5">${escapeHtml(p.name)}</h1>
            <p class="text-xs sm:text-sm text-azure-100/90 mt-1">${escapeHtml(p.email)}</p>
          </div>
          <div class="px-6 pb-6 text-center">
            <div class="w-20 h-20 -mt-10 mx-auto rounded-2xl bg-gradient-to-br from-cobalt-950 via-cobalt-800 to-azure-500 text-white font-display font-extrabold text-2xl ring-4 ring-white shadow-lg flex items-center justify-center">
              ${escapeHtml(initials)}
            </div>
            <div class="flex flex-wrap items-center justify-center gap-3 mt-4">
              <button type="button" onclick="switchDashboardTab('profile')" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cobalt-950 hover:bg-cobalt-900 text-white font-display font-bold text-xs sm:text-sm shadow-sm transition-colors">
                ${icons.edit}
                <span>Edit Profile</span>
              </button>
              <button type="button" onclick="logoutStudent()" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/70 text-rose-600 font-display font-bold text-xs sm:text-sm transition-colors">
                ${icons.logout}
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm p-4 sm:p-5 flex items-center gap-3.5 min-w-0">
            <span class="w-10 h-10 rounded-xl bg-azure-50 text-cobalt-800 flex items-center justify-center shrink-0">${icons.mail}</span>
            <div class="min-w-0">
              <p class="text-xs font-medium text-slatecopy">Email</p>
              <p class="text-sm font-bold text-cobalt-950 truncate mt-0.5">${escapeHtml(p.email)}</p>
            </div>
          </div>
          <div class="bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm p-4 sm:p-5 flex items-center justify-between gap-3 min-w-0">
            <div class="flex items-center gap-3.5 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-azure-50 text-cobalt-800 flex items-center justify-center shrink-0">${icons.phone}</span>
              <div class="min-w-0">
                <p class="text-xs font-medium text-slatecopy">Phone</p>
                <p class="text-sm font-bold text-cobalt-950 truncate tabular-nums mt-0.5">${escapeHtml(hasPhone ? p.phone : 'Not added yet')}</p>
              </div>
            </div>
            ${hasPhone ? icons.checkCircle : ''}
          </div>
        </div>

        ${noticeCard}

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <button type="button" onclick="switchDashboardTab('courses')" class="bg-white hover:border-azure-400 rounded-2xl border border-coolborder/90 shadow-cool-sm p-5 text-center space-y-2.5 transition-all group">
            <span class="w-11 h-11 rounded-xl bg-azure-50 group-hover:bg-azure-100 text-cobalt-800 flex items-center justify-center mx-auto transition-colors">${icons.courses}</span>
            <p class="font-display font-bold text-sm text-cobalt-950">My Courses</p>
            <p class="text-xs text-slatecopy tabular-nums">${courses.length} enrolled</p>
          </button>
          <button type="button" onclick="switchDashboardTab('mock-tests')" class="bg-white hover:border-azure-400 rounded-2xl border border-coolborder/90 shadow-cool-sm p-5 text-center space-y-2.5 transition-all group">
            <span class="w-11 h-11 rounded-xl bg-azure-50 group-hover:bg-azure-100 text-cobalt-800 flex items-center justify-center mx-auto transition-colors">${icons.mockTests}</span>
            <p class="font-display font-bold text-sm text-cobalt-950">Mock Tests</p>
            <p class="text-xs text-slatecopy tabular-nums">${results.length} saved</p>
          </button>
          <button type="button" onclick="switchDashboardTab('progress')" class="bg-white hover:border-azure-400 rounded-2xl border border-coolborder/90 shadow-cool-sm p-5 text-center space-y-2.5 transition-all group">
            <span class="w-11 h-11 rounded-xl bg-azure-50 group-hover:bg-azure-100 text-cobalt-800 flex items-center justify-center mx-auto transition-colors">${icons.progress}</span>
            <p class="font-display font-bold text-sm text-cobalt-950">Progress</p>
            <p class="text-xs text-slatecopy tabular-nums">${lp.course_progress_percent || 0}% complete</p>
          </button>
          <button type="button" onclick="switchDashboardTab('profile')" class="bg-white hover:border-azure-400 rounded-2xl border border-coolborder/90 shadow-cool-sm p-5 text-center space-y-2.5 transition-all group">
            <span class="w-11 h-11 rounded-xl bg-azure-50 group-hover:bg-azure-100 text-cobalt-800 flex items-center justify-center mx-auto transition-colors">${icons.settings}</span>
            <p class="font-display font-bold text-sm text-cobalt-950">Settings</p>
            <p class="text-xs text-slatecopy">Profile &amp; goals</p>
          </button>
        </div>`;
    } else if (tab === 'courses') {
      mainContent = `
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm px-5 py-4">
          <div>
            <h2 class="font-display font-extrabold text-xl text-cobalt-950">My Courses</h2>
            <p class="text-xs text-slatecopy mt-0.5">${courses.length} active enrollment(s)</p>
          </div>
          <button type="button" onclick="openCoursesPage()" class="btn-azure px-4 py-2 rounded-xl font-display font-bold text-xs">Browse All Courses &rarr;</button>
        </div>
        ${courses.length
          ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${courses
                .map(
                  (c) => `
                <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm space-y-4">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <p class="text-[11px] font-bold uppercase tracking-wider text-azure-600">${escapeHtml(c.category)}</p>
                      <h3 class="font-display font-extrabold text-lg text-cobalt-950 mt-1">${escapeHtml(c.title)}</h3>
                      <p class="text-xs text-slatecopy mt-0.5">${escapeHtml(c.mentor_name)} &bull; ${escapeHtml(c.schedule)}</p>
                    </div>
                    <span class="font-display font-extrabold text-sm text-azure-600 tabular-nums shrink-0">${c.progress_percent}%</span>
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
                    Open Lessons &amp; Assignments &rarr;
                  </button>
                </div>`
                )
                .join('')}
            </div>`
          : `<div class="bg-white rounded-2xl border border-coolborder/90 p-10 text-center space-y-3 shadow-cool-sm">
              <span class="w-12 h-12 rounded-2xl bg-azure-50 text-cobalt-800 flex items-center justify-center mx-auto">${icons.courses}</span>
              <p class="font-display font-bold text-base text-cobalt-950">You haven't enrolled in any courses yet.</p>
              <p class="text-xs sm:text-sm text-slatecopy max-w-md mx-auto">Explore IELTS Standard, IELTS Premium, Spoken English, Kids' English, Advanced Writing, and Grammar &amp; Basic Writing.</p>
              <button type="button" onclick="openCoursesPage()" class="btn-azure px-6 py-2.5 rounded-xl font-display font-bold text-sm">Browse All Courses &rarr;</button>
            </div>`}`;
    } else if (tab === 'mock-tests') {
      mainContent = `
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm px-5 py-4">
          <div>
            <h2 class="font-display font-extrabold text-xl text-cobalt-950">Mock Tests</h2>
            <p class="text-xs text-slatecopy mt-0.5">${results.length} saved mock test attempt(s)</p>
          </div>
          <button type="button" onclick="openMockTestPage('instructions')" class="btn-azure px-4 py-2 rounded-xl font-display font-bold text-xs">+ Take Free Mock Test</button>
        </div>
        ${results.length
          ? `<div class="space-y-3">
              ${results
                .map(
                  (r) => `
                <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2 text-xs text-slatecopy">
                      <span class="font-bold uppercase text-azure-600">${escapeHtml(r.test_type)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>${formatDate(r.submitted_at)}</span>
                    </div>
                    <h3 class="font-display font-bold text-base text-cobalt-950">${escapeHtml(r.test_title)}</h3>
                    <p class="text-xs text-slatecopy">Score: <strong class="text-cobalt-950 tabular-nums">${r.raw_score}/${r.max_score}</strong> (${r.percentage}%)</p>
                  </div>
                  <div class="flex items-center gap-3">
                    <div class="px-4 py-2 rounded-xl bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-center">
                      <p class="text-[10px] font-bold text-emeraldbrand-600 uppercase">Band</p>
                      <p class="font-display font-extrabold text-xl text-cobalt-950 leading-none tabular-nums">${r.estimated_band}</p>
                    </div>
                    <button type="button" onclick="viewSavedMockAttempt(${r.id})" class="px-4 py-2.5 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder text-cobalt-950 font-display font-bold text-xs">
                      Analysis &rarr;
                    </button>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
          : `<div class="bg-white rounded-2xl border border-coolborder/90 p-10 text-center space-y-3 shadow-cool-sm">
              <span class="w-12 h-12 rounded-2xl bg-azure-50 text-cobalt-800 flex items-center justify-center mx-auto">${icons.mockTests}</span>
              <p class="font-display font-bold text-base text-cobalt-950">No mock tests submitted yet.</p>
              <p class="text-xs text-slatecopy max-w-md mx-auto">Complete a Listening, Reading, or Writing mock test and your score will be saved here automatically.</p>
              <button type="button" onclick="openMockTestPage('instructions')" class="btn-azure px-6 py-2.5 rounded-xl font-display font-bold text-sm">Start Free Mock Test &rarr;</button>
            </div>`}`;
    } else if (tab === 'appointments') {
      mainContent = `
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm px-5 py-4">
          <div>
            <h2 class="font-display font-extrabold text-xl text-cobalt-950">My Appointments</h2>
            <p class="text-xs text-slatecopy mt-0.5">${appts.length} counseling booking(s)</p>
          </div>
          <button type="button" onclick="navigateTo('home', 'apply')" class="btn-azure px-4 py-2 rounded-xl font-display font-bold text-xs">+ Book Appointment</button>
        </div>
        ${appts.length
          ? `<div class="space-y-3">
              ${appts
                .map(
                  (a) => `
                <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2 text-xs">
                      <span class="font-bold text-azure-600">${escapeHtml(a.ref_code)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span class="capitalize font-semibold text-emeraldbrand-600">${escapeHtml(a.status)}</span>
                    </div>
                    <p class="font-display font-bold text-base text-cobalt-950">${escapeHtml(a.course_or_service)}</p>
                    <p class="text-xs text-slatecopy">${escapeHtml(a.preferred_uni)} &bull; ${escapeHtml(a.preferred_time)}</p>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
          : `<div class="bg-white rounded-2xl border border-coolborder/90 p-10 text-center space-y-3 shadow-cool-sm">
              <span class="w-12 h-12 rounded-2xl bg-azure-50 text-cobalt-800 flex items-center justify-center mx-auto">${icons.appointments}</span>
              <p class="font-display font-bold text-base text-cobalt-950">No appointments booked yet.</p>
              <p class="text-xs text-slatecopy max-w-md mx-auto">Schedule a one-to-one counseling session with our team at our office.</p>
              <button type="button" onclick="navigateTo('home', 'apply')" class="btn-azure px-6 py-2.5 rounded-xl font-display font-bold text-sm">Book Appointment &rarr;</button>
            </div>`}`;
    } else if (tab === 'profile') {
      mainContent = `
        <form onsubmit="saveStudentProfile(event)" class="bg-white rounded-2xl border border-coolborder/90 p-6 shadow-cool-sm space-y-5">
          <div class="flex items-center justify-between gap-3 border-b border-coolborder/80 pb-4">
            <div>
              <h2 class="font-display font-extrabold text-xl text-cobalt-950">Edit Profile &amp; Settings</h2>
              <p class="text-xs text-slatecopy mt-0.5">Keep your contact details and study abroad goals up to date.</p>
            </div>
            <button type="button" onclick="switchDashboardTab('overview')" class="text-xs font-bold text-azure-600 hover:text-cobalt-950 shrink-0">&larr; Back</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Full Name</label>
              <input id="prof-name" type="text" required value="${escapeHtml(p.name)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Phone Number</label>
              <input id="prof-phone" type="tel" required value="${escapeHtml(p.phone)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Email (Login ID)</label>
              <input type="email" disabled value="${escapeHtml(p.email)}" class="w-full rounded-xl border border-coolborder bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500" />
            </div>
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Institution</label>
              <input id="prof-institution" type="text" value="${escapeHtml(p.institution)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Target Country</label>
              <input id="prof-country" type="text" placeholder="e.g. UK, Canada, USA" value="${escapeHtml(p.target_country)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Target Degree</label>
              <select id="prof-degree" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none">
                ${['', 'Foundation', 'Bachelor', 'Masters', 'Diploma'].map((d) => `<option value="${d}" ${p.target_degree === d ? 'selected' : ''}>${d || 'Select degree...'}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-cobalt-950 mb-1.5">Target IELTS Band</label>
              <input id="prof-band" type="text" placeholder="e.g. 7.5" value="${escapeHtml(p.target_band)}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm focus:bg-white focus:border-azure-500 focus:outline-none" />
            </div>
          </div>
          <div class="flex flex-wrap gap-3 pt-2">
            <button type="submit" class="px-6 py-2.5 rounded-xl bg-cobalt-950 hover:bg-cobalt-900 text-white font-display font-bold text-sm transition-colors">Save Profile Changes</button>
            <button type="button" onclick="logoutStudent()" class="px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/70 text-rose-600 font-display font-bold text-sm transition-colors">Logout</button>
          </div>
        </form>`;
    } else {
      // Learning Progress
      mainContent = `
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Enrolled Courses</p>
            <p class="font-display font-extrabold text-3xl text-cobalt-950 tabular-nums mt-1">${lp.enrolled_count || 0}</p>
          </div>
          <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Overall Course %</p>
            <p class="font-display font-extrabold text-3xl text-azure-600 tabular-nums mt-1">${lp.course_progress_percent || 0}%</p>
          </div>
          <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Average Band</p>
            <p class="font-display font-extrabold text-3xl text-tealbrand tabular-nums mt-1">${lp.average_band ?? '—'}</p>
          </div>
          <div class="bg-white rounded-2xl border border-coolborder/90 p-5 shadow-cool-sm">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slatecopy">Best Band</p>
            <p class="font-display font-extrabold text-3xl text-emeraldbrand-600 tabular-nums mt-1">${lp.best_band ?? '—'}</p>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder/90 p-6 shadow-cool-sm space-y-4">
          <h3 class="font-display font-extrabold text-base text-cobalt-950">IELTS Mock Test Skill Progress</h3>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${(lp.by_skill || [])
              .map(
                (s) => `
              <div class="p-4 rounded-xl bg-ice/80 border border-coolborder space-y-2">
                <div class="flex items-center justify-between text-xs">
                  <p class="font-display font-bold text-sm text-cobalt-950 capitalize">${escapeHtml(s.test_type)}</p>
                  <span class="text-slatecopy font-medium">${s.attempts} attempt(s)</span>
                </div>
                <p class="font-display font-extrabold text-2xl text-azure-600 tabular-nums">${s.best_band ? `Band ${s.best_band}` : 'Not attempted'}</p>
                <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-azure-500 to-emeraldbrand-500" style="width:${s.latest_pct || 0}%"></div>
                </div>
                <button type="button" onclick="handleStartFreeMockClick('${escapeHtml(s.test_type)}')" class="text-xs font-bold text-tealbrand hover:underline">Practice ${escapeHtml(s.test_type)} &rarr;</button>
              </div>`
              )
              .join('')}
          </div>
        </div>`;
    }

    mount.innerHTML = `
      <div class="flex flex-col lg:flex-row gap-6 items-start">
        <aside class="w-full lg:w-[272px] shrink-0 space-y-4 lg:sticky lg:top-24">
          <div class="bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm p-6 text-center">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-cobalt-950 via-cobalt-800 to-azure-500 text-white font-display font-extrabold text-xl shadow-md flex items-center justify-center">
              ${escapeHtml(initials)}
            </div>
            <p class="font-display font-extrabold text-base text-cobalt-950 mt-3.5 truncate">${escapeHtml(p.name)}</p>
            <p class="text-xs text-slatecopy truncate mt-0.5">${escapeHtml(p.email)}</p>
          </div>

          <nav class="bg-white rounded-2xl border border-coolborder/90 shadow-cool-sm p-2.5 space-y-1" aria-label="Dashboard navigation">
            ${navItem('overview', 'Dashboard', icons.overview)}
            ${navItem('courses', 'My Courses', icons.courses, courses.length)}
            ${navItem('mock-tests', 'Mock Tests', icons.mockTests, results.length)}
            ${navItem('progress', 'Progress', icons.progress)}
            ${navItem('appointments', 'Appointments', icons.appointments, appts.length)}
            ${navItem('profile', 'Edit Profile', icons.profile)}
            <div class="my-1.5 border-t border-coolborder/80"></div>
            <button type="button" onclick="logoutStudent()" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-rose-600 hover:bg-rose-50 transition-colors">
              <span class="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">${icons.logout}</span>
              <span>Logout</span>
            </button>
          </nav>
        </aside>

        <div class="flex-1 min-w-0 w-full space-y-5">
          ${mainContent}
        </div>
      </div>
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
  function applySiteMedia(media) {
    if (!media) return;
    if (media.logo && media.logo.image_url) {
      document.querySelectorAll('[data-edu-logo-slot]').forEach((slot) => {
        if (!slot.dataset.defaultSvg) slot.dataset.defaultSvg = slot.innerHTML;
        slot.innerHTML = `<img src="${escapeHtml(media.logo.image_url)}" alt="${escapeHtml(media.logo.title || 'EduMigration')}" class="w-full h-full object-contain rounded-lg" />`;
      });
    }
    const bannersMount = document.getElementById('public-banners-mount');
    if (bannersMount) {
      const banners = Array.isArray(media.banners) ? media.banners : [];
      if (!banners.length) {
        bannersMount.innerHTML = '';
        return;
      }
      const isBn = typeof currentLang !== 'undefined' && currentLang === 'bn';
      bannersMount.innerHTML = `
        <section class="py-6 bg-white border-b border-coolborder">
          <div class="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 ${banners.length > 1 ? 'md:grid-cols-2' : ''} gap-4">
            ${banners.map((b) => {
              const t = (isBn && b.title_bn) ? b.title_bn : b.title;
              const sub = (isBn && b.subtitle_bn) ? b.subtitle_bn : b.subtitle;
              const cardInner = `
                <div class="relative rounded-2xl overflow-hidden border border-coolborder shadow-cool-sm group bg-ice">
                  <img src="${escapeHtml(b.image_url)}" alt="${escapeHtml(t || 'Banner')}" class="w-full h-44 sm:h-56 object-cover" loading="lazy" />
                  ${(t || sub) ? `
                    <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-cobalt-950/85 via-cobalt-950/45 to-transparent p-4 text-white">
                      ${t ? `<p class="font-display font-bold text-sm sm:text-base">${escapeHtml(t)}</p>` : ''}
                      ${sub ? `<p class="text-xs text-slate-200 mt-0.5">${escapeHtml(sub)}</p>` : ''}
                    </div>
                  ` : ''}
                </div>
              `;
              return b.link_url
                ? `<a href="${escapeHtml(b.link_url)}" target="_blank" rel="noopener noreferrer" class="block">${cardInner}</a>`
                : cardInner;
            }).join('')}
          </div>
        </section>
      `;
    }
  }

  function applySiteSettings(s) {
    if (!s || typeof s !== 'object') return;
    if (typeof I18N !== 'undefined' && I18N.en && I18N.bn) {
      const mapKeys = [
        ['hero_badge', 'hero_badge_en', 'hero_badge_bn'],
        ['hero_desc', 'hero_desc_en', 'hero_desc_bn'],
        ['hero_cta_1', 'hero_cta_1_en', 'hero_cta_1_bn'],
        ['hero_cta_2', 'hero_cta_2_en', 'hero_cta_2_bn'],
        ['stat_1_num', 'stat_1_num_en', 'stat_1_num_bn'],
        ['stat_2_num', 'stat_2_num_en', 'stat_2_num_bn'],
        ['stat_2_lbl', 'stat_2_lbl_en', 'stat_2_lbl_bn'],
        ['stat_3_num', 'stat_3_num_en', 'stat_3_num_bn'],
        ['stat_3_lbl', 'stat_3_lbl_en', 'stat_3_lbl_bn'],
        ['proc_heading', 'proc_heading_en', 'proc_heading_bn'],
        ['step_1_title', 'step_1_title_en', 'step_1_title_bn'],
        ['step_1_desc', 'step_1_desc_en', 'step_1_desc_bn'],
        ['step_2_title', 'step_2_title_en', 'step_2_title_bn'],
        ['step_2_desc', 'step_2_desc_en', 'step_2_desc_bn'],
        ['step_3_title', 'step_3_title_en', 'step_3_title_bn'],
        ['step_3_desc', 'step_3_desc_en', 'step_3_desc_bn'],
        ['office_hours', 'office_hours_en', 'office_hours_bn'],
        ['office_address', 'office_address_en', 'office_address_bn'],
      ];
      mapKeys.forEach(([i18nKey, enKey, bnKey]) => {
        if (s[enKey]) I18N.en[i18nKey] = s[enKey];
        if (s[bnKey]) I18N.bn[i18nKey] = s[bnKey];
      });
      if (s.hero_title_line1_en || s.hero_title_line2_en) {
        I18N.en.hero_title = `${escapeHtml(s.hero_title_line1_en || '')}<span class="block mt-1 bg-gradient-to-r from-azure-500 via-azure-600 to-tealbrand bg-clip-text text-transparent">${escapeHtml(s.hero_title_line2_en || '')}</span>`;
      }
      if (s.hero_title_line1_bn || s.hero_title_line2_bn) {
        I18N.bn.hero_title = `${escapeHtml(s.hero_title_line1_bn || '')}<span class="block mt-1 bg-gradient-to-r from-azure-500 via-azure-600 to-tealbrand bg-clip-text text-transparent">${escapeHtml(s.hero_title_line2_bn || '')}</span>`;
      }
      if (typeof applyLanguage === 'function' && typeof currentLang !== 'undefined') {
        applyLanguage(currentLang);
      }
    }

    if (s.phone_primary) {
      const cleanTel = s.phone_primary.replace(/[^+\d]/g, '');
      document.querySelectorAll('a[href="tel:+8801755040404"]').forEach((a) => {
        a.href = `tel:${cleanTel}`;
        if (a.textContent.includes('1755')) a.textContent = s.phone_primary;
        else {
          const p = a.querySelector('p:nth-child(2)');
          if (p) p.textContent = s.phone_primary;
        }
      });
    }
    if (s.phone_secondary) {
      const cleanTel2 = s.phone_secondary.replace(/[^+\d]/g, '');
      document.querySelectorAll('a[href="tel:+8801677899999"]').forEach((a) => {
        a.href = `tel:${cleanTel2}`;
        a.textContent = s.phone_secondary;
      });
    }
    if (s.whatsapp_number) {
      const waClean = s.whatsapp_number.replace(/\D/g, '');
      document.querySelectorAll('a[href="https://wa.me/8801755040404"]').forEach((a) => {
        a.href = `https://wa.me/${waClean}`;
      });
    }
    if (s.contact_email) {
      document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
        a.href = `mailto:${s.contact_email}`;
        const span = a.querySelector('span:last-child');
        if (span) span.textContent = s.contact_email;
      });
    }
    if (s.facebook_url) {
      document.querySelectorAll('a[href*="facebook.com"]').forEach((a) => {
        a.href = s.facebook_url;
        const span = a.querySelector('span:last-child');
        if (span) span.textContent = s.facebook_url.replace(/^https?:\/\/(www\.)?/, '');
      });
    }
    if (s.instagram_url) {
      document.querySelectorAll('a[href*="instagram.com"]').forEach((a) => {
        a.href = s.instagram_url;
      });
    }
  }

  function applyPublicDataPayload(data) {
    if (window.EDU_DATA && data && Array.isArray(data.universities)) {
      window.EDU_DATA.countries = data.countries;
      window.EDU_DATA.services = data.services;
      window.EDU_DATA.ieltsSuccessList = data.ieltsSuccessList;
      window.EDU_DATA.visaSuccessList = data.visaSuccessList;
      window.EDU_DATA.mentors = data.mentors;
      window.EDU_DATA.studentReviews = data.studentReviews;
      window.EDU_DATA.universities = data.universities;
      window.__EDU_MEDIA = data.media || null;

      if (typeof window.renderMarquee === 'function') window.renderMarquee();
      if (typeof window.renderIelts === 'function') window.renderIelts();
      if (typeof window.renderVisa === 'function') window.renderVisa();
      if (typeof window.renderMentors === 'function') window.renderMentors();
      if (typeof window.renderFeaturedUnis === 'function') window.renderFeaturedUnis();
      if (typeof window.renderReviews === 'function') window.renderReviews();
      if (typeof syncEmptySections === 'function') syncEmptySections();
      applySiteMedia(data.media);
      applySiteSettings(data.settings);
    }
  }

  async function hydratePublicData() {
    if (window.__EDU_BOOTSTRAP__) {
      applyPublicDataPayload(window.__EDU_BOOTSTRAP__);
      return;
    }
    try {
      const data = await apiRequest('/public/home');
      applyPublicDataPayload(data);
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

  document.addEventListener('DOMContentLoaded', () => {
    wireForms();
    updateAuthNavbar();
    restoreSession();
    hydratePublicData();
  });
})();
