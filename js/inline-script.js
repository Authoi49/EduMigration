// Extracted inline script from index.html
// This file contains functions that must remain globally available

let currentLang = "en";
window.currentLang = currentLang;

window.setLanguage = function (lang) {
  currentLang = I18N[lang] ? lang : "en";
  window.currentLang = currentLang;
  const dict = I18N[currentLang];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.getAttribute("data-i18n-html");
    if (dict[key]) el.innerHTML = dict[key];
  });
  document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-lang-btn") === currentLang);
  });
};

// Duplicate function kept for compatibility (api-client.js also defines navigateTo)
window.navigateTo = function (view, sectionId) {
  if (view === "universities") {
    showOnlyView("universities-view");
    if (typeof window.renderDirectory === "function") window.renderDirectory();
    highlightNav("");
    return;
  }
  if (view === "courses") {
    window.openCoursesPage();
    return;
  }
  if (view === "mock-tests") {
    window.openMockTestPage();
    return;
  }
  if (view === "dashboard") {
    window.openStudentDashboard(sectionId || "courses");
    return;
  }

  showOnlyView("home-view");
  if (sectionId) {
    setTimeout(() => {
      const target = document.getElementById(sectionId);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 45);
    highlightNav(sectionId);
  } else {
    highlightNav("home");
  }
};

// Auth modal functions
window.openAuthModal = function (mode = "login", reason = "") {
  window.switchAuthTab(mode);
  showAuthContextBanner(reason);
  const modal = document.getElementById("auth-modal");
  if (modal) modal.classList.remove("hidden");
};

window.closeAuthModal = function () {
  const modal = document.getElementById("auth-modal");
  if (modal) modal.classList.add("hidden");
  setAuthFeedback("");
  showAuthContextBanner("");
};

window.switchAuthTab = function (mode) {
  state.authMode = mode === "signup" ? "signup" : "login";
  state.forgotMode = false;
  const isSignup = state.authMode === "signup";
  const titleEl = document.getElementById("auth-modal-title");
  const submitEl = document.getElementById("auth-submit-btn");
  const signupFields = document.getElementById("auth-signup-fields");
  const forgotBox = document.getElementById("auth-forgot-box");
  const passwordInput = document.getElementById("auth-password");
  const authForm = document.getElementById("auth-form");
  const demoHint = document.getElementById("auth-demo-hint");

  if (authForm) authForm.classList.remove("hidden");
  if (forgotBox) forgotBox.classList.add("hidden");
  if (titleEl) titleEl.textContent = isSignup ? "Create Student Account" : "Student Login";
  if (submitEl) submitEl.textContent = isSignup ? "Create Account" : "Login";
  if (signupFields) signupFields.classList.toggle("hidden", !isSignup);
  if (demoHint) demoHint.classList.toggle("hidden", isSignup);

  ["auth-name", "auth-phone"].forEach((id) => {
    const inp = document.getElementById(id);
    if (inp) inp.required = isSignup;
  });
  if (passwordInput) passwordInput.required = true;

  const tabSignup = document.getElementById("auth-tab-signup");
  const tabLogin = document.getElementById("auth-tab-login");
  if (tabSignup) {
    tabSignup.className = isSignup
      ? "py-2 rounded-lg text-xs font-bold bg-azure-500 text-white"
      : "py-2 rounded-lg text-xs font-bold text-slatecopy";
  }
  if (tabLogin) {
    tabLogin.className = !isSignup
      ? "py-2 rounded-lg text-xs font-bold bg-azure-500 text-white"
      : "py-2 rounded-lg text-xs font-bold text-slatecopy";
  }
  setAuthFeedback("");
};

window.fillDemoCredentials = function () {
  window.switchAuthTab("login");
  const email = document.getElementById("auth-email");
  const pass = document.getElementById("auth-password");
  if (email) email.value = "student@edumigration.demo";
  if (pass) pass.value = "EduDemo123!";
};

window.triggerForgetPass = function () {
  state.forgotMode = true;
  const authForm = document.getElementById("auth-form");
  const forgotBox = document.getElementById("auth-forgot-box");
  const titleEl = document.getElementById("auth-modal-title");
  if (authForm) authForm.classList.add("hidden");
  if (forgotBox) forgotBox.classList.remove("hidden");
  if (titleEl) titleEl.textContent = "Forgot Password";
  const fEmail = document.getElementById("forgot-email");
  const loginEmail = document.getElementById("auth-email");
  if (fEmail && loginEmail && loginEmail.value) fEmail.value = loginEmail.value;
  const fb = document.getElementById("forgot-feedback");
  if (fb) fb.classList.add("hidden");
};

window.openStudentDashboard = function (sectionId) {
  const m = document.getElementById("student-dashboard-modal");
  if (m) m.classList.remove("hidden");
};

window.closeStudentDashboard = function () {
  const m = document.getElementById("student-dashboard-modal");
  if (m) m.classList.add("hidden");
};

window.openAuthModal = function (mode = "signup") {
  window.switchAuthTab(mode);
  const fb = document.getElementById("auth-feedback");
  if (fb) fb.classList.add("hidden");
  const m = document.getElementById("auth-modal");
  if (m) m.classList.remove("hidden");
};

window.closeStudentDashboard = function () {
  const m = document.getElementById("student-dashboard-modal");
  if (m) m.classList.add("hidden");
};

window.switchAuthTab = function (mode) {
  const isSignup = mode === "signup";
  document.getElementById("auth-modal-title").textContent = isSignup ? "Sign Up" : "Login";
  document.getElementById("auth-submit-btn").textContent = isSignup ? "Create Account" : "Login";
  document.getElementById("auth-signup-fields").classList.toggle("hidden", !isSignup);
  document.getElementById("auth-tab-signup").className = isSignup
    ? "py-2 rounded-lg text-xs font-bold bg-azure-500 text-white"
    : "py-2 rounded-lg text-xs font-bold text-slatecopy";
  document.getElementById("auth-tab-login").className = !isSignup
    ? "py-2 rounded-lg text-xs font-bold bg-azure-500 text-white"
    : "py-2 rounded-lg text-xs font-bold text-slatecopy";
};

window.triggerForgetPass = function () {
  const fb = document.getElementById("auth-feedback");
  if (!fb) return;
  fb.textContent = "Please contact Admin on WhatsApp (+880 1755-040404) to reset your password.";
  fb.classList.remove("hidden");
};

// Coverflow and render functions (from original inline script)
let ieltsIdx = 0;
let visaIdx = 0;
let ieltsTimer = null;
let visaTimer = null;

function renderCoverflow(stageId, dotsId, items, activeIdx, type) {
  const stage = document.getElementById(stageId);
  const dots = document.getElementById(dotsId);
  if (!stage || !dots) return;
  const n = items.length;
  stage.innerHTML = items.map((item, i) => {
    let off = i - activeIdx;
    if (off > n / 2) off -= n;
    if (off < -n / 2) off += n;
    const abs = Math.abs(off);
    const tx = off * 66;
    const tz = abs === 0 ? 45 : abs === 1 ? -85 : -190;
    const ry = off === 0 ? 0 : off > 0 ? -16 : 16;
    const sc = abs === 0 ? 1 : abs === 1 ? 0.84 : 0.7;
    const op = abs === 0 ? 1 : abs === 1 ? 0.72 : 0.25;
    const z = 30 - abs * 10;
    const blur = abs === 0 ? "none" : abs === 1 ? "blur(0.4px)" : "blur(1.2px)";
    const transformVal = `translate3d(${tx}%, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
    const initials = item.initials || item.name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();

    if (type === "ielts") {
      return `<div class="cf-card bg-white rounded-3xl border border-coolborder shadow-cool-lg overflow-hidden cursor-pointer flex flex-col"
             style="transform:${transformVal}; opacity:${op}; z-index:${z}; filter:${blur};"
             onclick="ieltsIdx=${i}; renderIelts();"><div class="bg-gradient-to-r from-[#062441] via-[#0B3C5D] to-[#0D9488] px-5 py-4 flex items-center justify-between gap-3 text-white relative"><div class="flex items-center gap-3 min-w-0"><div class="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-display font-bold text-sm shrink-0">${initials}</div><div class="min-w-0"><h3 class="font-display font-extrabold text-base sm:text-lg leading-tight truncate">${item.name}</h3><p class="text-[11px] sm:text-xs text-teal-100/90 mt-0.5 truncate">${item.track || ("IELTS Academic · " + item.year)}</p></div></div><div class="${abs === 0 ? "stamp-badge" : ""} w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-white border-2 border-dashed border-emeraldbrand-500 shadow-md flex flex-col items-center justify-center shrink-0 text-center -rotate-6"><span class="font-display font-extrabold text-[8px] text-emeraldbrand-600 uppercase leading-tight">IELTS</span><span class="font-display font-extrabold text-[8px] text-emeraldbrand-600 uppercase leading-tight">BAND ${item.band}</span></div></div><div class="p-5 flex-1 flex flex-col justify-between gap-4"><div class="rounded-2xl bg-ice/90 border border-coolborder p-3.5 flex items-center justify-between gap-3"><div class="min-w-0"><p class="font-display font-extrabold text-sm sm:text-base text-cobalt-950 truncate">${item.course}</p><p class="text-xs font-semibold text-azure-600 mt-0.5 truncate">${item.badge}</p></div><img src="${item.img}" alt="${item.name}" class="w-24 h-16 rounded-xl object-cover shrink-0" /></div><p class="text-xs sm:text-sm text-slatecopy leading-relaxed">&ldquo;${item.quote}&rdquo;</p><div class="pt-3 border-t border-coolborder flex items-center justify-between gap-2"><span class="px-3 py-1 rounded-full bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-emeraldbrand-600 font-display font-bold text-[10px] sm:text-[11px] truncate">${item.badge}</span><span class="px-3 py-1 rounded-full bg-ice border border-coolborder text-cobalt-900 font-display font-bold text-[11px] shrink-0">${item.course}</span></div></div></div>`;
    } else {
      return `<div class="cf-card bg-white rounded-3xl border border-coolborder shadow-cool-lg overflow-hidden cursor-pointer flex flex-col"
             style="transform:${transformVal}; opacity:${op}; z-index:${z}; filter:${blur};"
             onclick="visaIdx=${i}; renderVisa();"><div class="bg-gradient-to-r from-[#071F3E] via-[#0B3D80] to-[#128BFF] px-5 py-4 flex items-center justify-between gap-3 text-white relative"><div class="flex items-center gap-3 min-w-0"><div class="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-display font-bold text-sm shrink-0">${initials}</div><div class="min-w-0"><h3 class="font-display font-extrabold text-base sm:text-lg leading-tight truncate">${item.name}</h3><p class="text-[11px] sm:text-xs text-azure-100/90 mt-0.5 truncate">${item.country} &bull; Approved &bull; ${item.year}</p></div></div><div class="${abs === 0 ? "stamp-badge" : ""} w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-white border-2 border-dashed border-emeraldbrand-500 shadow-md flex flex-col items-center justify-center shrink-0 text-center -rotate-6"><span class="font-display font-extrabold text-[8px] text-emeraldbrand-600 uppercase leading-tight">VISA</span><span class="font-display font-extrabold text-[8px] text-emeraldbrand-600 uppercase leading-tight">APPROVED</span><span class="font-display font-bold text-[6px] text-azure-600 uppercase tracking-tight leading-none mt-0.5">EDUMIGRATION</span></div></div><div class="p-5 flex-1 flex flex-col justify-between gap-4"><div class="rounded-2xl bg-ice/90 border border-coolborder p-3.5 flex items-center justify-between gap-3"><div class="min-w-0"><p class="font-display font-extrabold text-sm sm:text-base text-cobalt-950 truncate">${item.uni}</p><p class="text-xs font-semibold text-azure-600 mt-0.5 truncate">${item.degree}</p></div><div class="relative w-24 h-16 rounded-xl overflow-hidden border border-coolborder shrink-0 bg-cobalt-950"><img src="${item.img}" alt="${item.name} Visa Approved" class="w-full h-full object-cover" /><span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-cobalt-950/80 text-white text-[8px] font-display font-bold flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emeraldbrand-500"></span>PHOTO</span></div></div><p class="text-xs sm:text-sm text-slatecopy leading-relaxed">&ldquo;${item.quote || "From documentation to visa approval, EduMigration stood beside me at every single step."}&rdquo;</p><div class="pt-3 border-t border-coolborder flex items-center justify-between gap-2"><span class="px-3 py-1 rounded-full bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-emeraldbrand-600 font-display font-bold text-[10px] sm:text-[11px] truncate">${item.badge || "Fast-Track Offer · Scholarship"}</span><span class="px-3 py-1 rounded-full bg-ice border border-coolborder text-cobalt-900 font-display font-bold text-[11px] shrink-0">${item.country}</span></div></div></div>`;
    }
  }).join("");
  dots.innerHTML = items.map((_, i) => `<button type="button" aria-label="Slide ${i + 1}" onclick="ieltsIdx=${i}; renderIelts();" class="h-2 rounded-full transition-all ${i === activeIdx ? (type === "ielts" ? "w-7 bg-tealbrand" : "w-7 bg-azure-500") : "w-2 bg-slate-300"}"></button>`).join("");
}
window.renderIelts = function renderIelts() { renderCoverflow("ielts-stage", "ielts-dots", EDU_DATA.ieltsSuccessList, ieltsIdx, "ielts"); };
window.renderVisa = function renderVisa() { renderCoverflow("visa-stage", "visa-dots", EDU_DATA.visaSuccessList, visaIdx, "visa"); };

window.closeIeltsDropdown = function () {
    const grp = document.getElementById("ielts-nav-group");
    if (grp) grp.classList.add("dropdown-force-closed");
}