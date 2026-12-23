let currentLang = 'en';
let selectedCountry = 'All';
let selectedDegree = 'All';
let ieltsIdx = 0;
let visaIdx = 0;
let ieltsTimer = null;
let visaTimer = null;

function popElem(el) {
  if (!el) return;
  el.classList.remove('is-popping');
  void el.offsetWidth;
  el.classList.add('is-popping');
}

function setLanguage(lang) {
  currentLang = I18N[lang] ? lang : 'en';
  window.currentLang = currentLang;
  const dict = I18N[currentLang];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const key = el.getAttribute('data-i18n-html');
    if (dict[key]) el.innerHTML = dict[key];
  });
  document.querySelectorAll('[data-lang-btn]').forEach(btn => {
    btn.classList.toggle('is-active', btn.getAttribute('data-lang-btn') === currentLang);
  });
}

function navigateTo(view, sectionId) {
  const homeView = document.getElementById('home-view');
  const uniView = document.getElementById('universities-view');
  if (view === 'universities') {
    if (homeView) homeView.classList.add('hidden');
    if (uniView) uniView.classList.remove('hidden');
    renderDirectory();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    if (uniView) uniView.classList.add('hidden');
    if (homeView) homeView.classList.remove('hidden');
    if (sectionId) {
      setTimeout(() => {
        const target = document.getElementById(sectionId);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  document.querySelectorAll('[data-nav]').forEach(btn => {
    const active = sectionId ? btn.getAttribute('data-nav') === sectionId : (view === 'home' && btn.getAttribute('data-nav') === 'home');
    btn.classList.toggle('is-active', active);
  });
}

function toggleMobileMenu(force) {
  const drawer = document.getElementById('mobile-menu-drawer');
  if (!drawer) return;
  if (typeof force === 'boolean') drawer.classList.toggle('hidden', !force);
  else drawer.classList.toggle('hidden');
}

function mobileNav(view, sectionId) {
  toggleMobileMenu(false);
  navigateTo(view, sectionId);
}

function jumpWithDegreeFilter(degree) {
  selectedDegree = degree;
  navigateTo('universities');
}

function selectCourseForApply(uniLabel, courseName) {
  navigateTo('home', 'apply');
  setTimeout(() => {
    const uniInput = document.getElementById('f-uni');
    const courseSel = document.getElementById('f-course');
    if (uniInput && uniLabel) uniInput.value = uniLabel;
    if (courseSel && courseName) {
      for (let i = 0; i < courseSel.options.length; i++) {
        if (courseSel.options[i].value === courseName) { courseSel.selectedIndex = i; break; }
      }
    }
  }, 120);
}

function openOnlineClassPopup() {
  const m = document.getElementById('quick-hub-modal');
  if (m) m.classList.remove('hidden');
}
function closeOnlineClassPopup() {
  const m = document.getElementById('quick-hub-modal');
  if (m) m.classList.add('hidden');
}

function openStudentDashboard() {
  const m = document.getElementById('student-dashboard-modal');
  if (m) m.classList.remove('hidden');
}
function closeStudentDashboard() {
  const m = document.getElementById('student-dashboard-modal');
  if (m) m.classList.add('hidden');
}

function switchAuthTab(mode) {
  const isSignup = mode === 'signup';
  document.getElementById('auth-modal-title').textContent = isSignup ? 'Sign Up' : 'Login';
  document.getElementById('auth-submit-btn').textContent = isSignup ? 'Create Account' : 'Login';
  document.getElementById('auth-signup-fields').classList.toggle('hidden', !isSignup);
  document.getElementById('auth-tab-signup').className = isSignup ? 'py-2 rounded-lg text-xs font-bold bg-azure-500 text-white' : 'py-2 rounded-lg text-xs font-bold text-slatecopy';
  document.getElementById('auth-tab-login').className = !isSignup ? 'py-2 rounded-lg text-xs font-bold bg-azure-500 text-white' : 'py-2 rounded-lg text-xs font-bold text-slatecopy';
}

function openAuthModal(mode = 'signup') {
  switchAuthTab(mode);
  const fb = document.getElementById('auth-feedback');
  if (fb) fb.classList.add('hidden');
  const m = document.getElementById('auth-modal');
  if (m) m.classList.remove('hidden');
}
function closeAuthModal() {
  const m = document.getElementById('auth-modal');
  if (m) m.classList.add('hidden');
}
function triggerForgetPass() {
  const fb = document.getElementById('auth-feedback');
  if (!fb) return;
  fb.textContent = 'Please contact Admin on WhatsApp (+880 1755-040404) to reset your password.';
  fb.classList.remove('hidden');
}

function parseYouTubeUrl(url) {
  if (!url) return null;
  const isShort = url.includes('/shorts/');
  let id = '';
  const shortMatch = url.match(/\/shorts\/([a-zA-Z0-9_-]{6,})/);
  const beMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  const vMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
  if (shortMatch) id = shortMatch[1];
  else if (beMatch) id = beMatch[1];
  else if (vMatch) id = vMatch[1];
  return id ? { id, isShort } : null;
}

function openVideoModal(title, url) {
  const parsed = parseYouTubeUrl(url);
  if (!parsed) return;
  const modal = document.getElementById('video-modal');
  const box = document.getElementById('video-modal-box');
  const wrap = document.getElementById('video-iframe-wrap');
  document.getElementById('video-modal-title').textContent = title;
  if (parsed.isShort) {
    box.className = 'bg-cobalt-950 rounded-3xl border border-white/15 shadow-2xl w-full max-w-sm overflow-hidden';
    wrap.className = 'relative w-full aspect-[9/16] bg-black max-h-[75vh]';
  } else {
    box.className = 'bg-cobalt-950 rounded-3xl border border-white/15 shadow-2xl w-full max-w-2xl overflow-hidden';
    wrap.className = 'relative w-full aspect-video bg-black';
  }
  wrap.innerHTML = `<iframe class="absolute inset-0 w-full h-full" src="https://www.youtube-nocookie.com/embed/${parsed.id}?autoplay=1&rel=0" title="${title}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  modal.classList.remove('hidden');
}

function closeVideoModal() {
  const modal = document.getElementById('video-modal');
  const wrap = document.getElementById('video-iframe-wrap');
  if (wrap) wrap.innerHTML = '';
  if (modal) modal.classList.add('hidden');
}

function renderFlagIcon(iso, name) {
  if (!iso) return '<span aria-hidden="true">&#127757;</span>';
  return `<img src="https://flagcdn.com/w40/${iso}.png" alt="${name}" class="w-4 h-3 rounded-[2px] object-cover shrink-0 shadow-[0_0_0_1px_rgba(15,23,42,0.08)]" loading="lazy" />`;
}

function renderMarquee() {
  const cTrack = document.getElementById('marquee-countries');
  const sTrack = document.getElementById('marquee-services');
  const cItems = EDU_DATA.countries.map(c => `<span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-ice border border-coolborder text-xs font-display font-bold text-cobalt-900 whitespace-nowrap">${renderFlagIcon(c.iso, c.name)}<span>${c.name}</span></span>`).join('');
  const sItems = EDU_DATA.services.map(s => `<span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-azure-50 border border-azure-100 text-xs font-semibold text-azure-600 whitespace-nowrap">&bull; ${s}</span>`).join('');
  if (cTrack) cTrack.innerHTML = cItems + cItems;
  if (sTrack) sTrack.innerHTML = sItems + sItems;
}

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
    const blur = abs === 0 ? 'none' : abs === 1 ? 'blur(0.4px)' : 'blur(1.2px)';
    const transformVal = `translate3d(${tx}%, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
    const initials = item.initials || item.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

    if (type === 'ielts') {
      return `
        <div class="cf-card bg-white rounded-3xl border border-coolborder shadow-cool-lg overflow-hidden cursor-pointer flex flex-col"
             style="transform:${transformVal}; opacity:${op}; z-index:${z}; filter:${blur};"
             onclick="ieltsIdx=${i}; renderIelts();">
          <!-- Header -->
          <div class="bg-gradient-to-r from-[#062441] via-[#0B3C5D] to-[#0D9488] px-5 py-4 flex items-center justify-between gap-3 text-white relative">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-display font-bold text-sm shrink-0">${initials}</div>
              <div class="min-w-0">
                <h3 class="font-display font-extrabold text-base sm:text-lg leading-tight truncate">${item.name}</h3>
                <p class="text-[11px] sm:text-xs text-teal-100/90 mt-0.5 truncate">${item.track || ('IELTS Academic · ' + item.year)}</p>
              </div>
            </div>
            <div class="${abs === 0 ? 'stamp-badge' : ''} w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-white border-2 border-dashed border-tealbrand/80 shadow-md flex flex-col items-center justify-center shrink-0 text-center -rotate-6">
              <span class="font-display font-bold text-[7px] text-tealbrand uppercase tracking-wider leading-none">IELTS</span>
              <span class="font-display font-extrabold text-[11px] text-cobalt-950 leading-tight mt-0.5">BAND ${item.band}</span>
              <span class="font-display font-bold text-[6px] text-slate-500 uppercase tracking-tight leading-none mt-0.5">EDUMIGRATION</span>
            </div>
          </div>
          <!-- Body -->
          <div class="p-5 flex-1 flex flex-col justify-between gap-4">
            <div class="rounded-2xl bg-ice/90 border border-coolborder p-3.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="font-display font-extrabold text-sm sm:text-base text-cobalt-950">Overall Band ${item.band}</p>
                <p class="text-xs font-semibold text-tealbrand mt-0.5">${item.track || ('IELTS Academic · ' + item.year)}</p>
              </div>
              <div class="relative w-24 h-16 rounded-xl overflow-hidden border border-coolborder shrink-0 bg-cobalt-950">
                <img src="${item.img}" alt="${item.name} IELTS Reel" class="w-full h-full object-cover" />
                <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-cobalt-950/80 text-white text-[8px] font-display font-bold flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-emeraldbrand-500"></span>REEL
                </span>
              </div>
            </div>
            <p class="text-xs sm:text-sm text-slatecopy leading-relaxed">&ldquo;${item.quote}&rdquo;</p>
            <div class="pt-3 border-t border-coolborder flex items-center justify-between gap-2">
              <span class="px-3 py-1 rounded-full bg-azure-50 border border-azure-100 text-azure-600 font-display font-bold text-[10px] sm:text-[11px] truncate">${item.badge || item.course}</span>
              <button type="button" onclick="event.stopPropagation(); navigateTo('home', 'student-reviews')" class="px-3.5 py-1.5 rounded-full bg-cobalt-950 hover:bg-tealbrand text-white font-display font-bold text-[11px] inline-flex items-center gap-1 shrink-0 transition-colors">
                <span>&#9654;</span> IELTS Story
              </button>
            </div>
          </div>
        </div>`;
    }

    return `
      <div class="cf-card bg-white rounded-3xl border border-coolborder shadow-cool-lg overflow-hidden cursor-pointer flex flex-col"
           style="transform:${transformVal}; opacity:${op}; z-index:${z}; filter:${blur};"
           onclick="visaIdx=${i}; renderVisa();">
        <!-- Header -->
        <div class="bg-gradient-to-r from-[#071F3E] via-[#0B3D80] to-[#128BFF] px-5 py-4 flex items-center justify-between gap-3 text-white relative">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-display font-bold text-sm shrink-0">${initials}</div>
            <div class="min-w-0">
              <h3 class="font-display font-extrabold text-base sm:text-lg leading-tight truncate">${item.name}</h3>
              <p class="text-[11px] sm:text-xs text-azure-100 mt-0.5 truncate">${item.country} &bull; Approved &bull; ${item.year}</p>
            </div>
          </div>
          <div class="${abs === 0 ? 'stamp-badge' : ''} w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-white border-2 border-dashed border-emeraldbrand-500 shadow-md flex flex-col items-center justify-center shrink-0 text-center -rotate-6">
            <span class="font-display font-extrabold text-[8px] text-emeraldbrand-600 uppercase leading-tight">VISA</span>
            <span class="font-display font-extrabold text-[8px] text-emeraldbrand-600 uppercase leading-tight">APPROVED</span>
            <span class="font-display font-bold text-[6px] text-azure-600 uppercase tracking-tight leading-none mt-0.5">EDUMIGRATION</span>
          </div>
        </div>
        <!-- Body -->
        <div class="p-5 flex-1 flex flex-col justify-between gap-4">
          <div class="rounded-2xl bg-ice/90 border border-coolborder p-3.5 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="font-display font-extrabold text-sm sm:text-base text-cobalt-950 truncate">${item.uni}</p>
              <p class="text-xs font-semibold text-azure-600 mt-0.5 truncate">${item.degree}</p>
            </div>
            <div class="relative w-24 h-16 rounded-xl overflow-hidden border border-coolborder shrink-0 bg-cobalt-950">
              <img src="${item.img}" alt="${item.name} Visa Approved" class="w-full h-full object-cover" />
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-cobalt-950/80 text-white text-[8px] font-display font-bold flex items-center gap-1">
                <span class="w-1.5 h-1.5 rounded-full bg-emeraldbrand-500"></span>PHOTO
              </span>
            </div>
          </div>
          <p class="text-xs sm:text-sm text-slatecopy leading-relaxed">&ldquo;${item.quote || 'From documentation to visa approval, EduMigration stood beside me at every single step.'}&rdquo;</p>
          <div class="pt-3 border-t border-coolborder flex items-center justify-between gap-2">
            <span class="px-3 py-1 rounded-full bg-emeraldbrand-50 border border-emeraldbrand-500/20 text-emeraldbrand-600 font-display font-bold text-[10px] sm:text-[11px] truncate">${item.badge || 'Fast-Track Offer · Scholarship'}</span>
            <span class="px-3 py-1 rounded-full bg-ice border border-coolborder text-cobalt-900 font-display font-bold text-[11px] shrink-0">${item.country}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  dots.innerHTML = items.map((_, i) => `
    <button type="button" aria-label="Slide ${i + 1}" onclick="${type === 'ielts' ? `ieltsIdx=${i};renderIelts();` : `visaIdx=${i};renderVisa();`}"
            class="h-2 rounded-full transition-all ${i === activeIdx ? (type === 'ielts' ? 'w-7 bg-tealbrand' : 'w-7 bg-azure-500') : 'w-2 bg-slate-300'}"></button>
  `).join('');
}

function renderIelts() { renderCoverflow('ielts-stage', 'ielts-dots', EDU_DATA.ieltsSuccessList, ieltsIdx, 'ielts'); }
function renderVisa() { renderCoverflow('visa-stage', 'visa-dots', EDU_DATA.visaSuccessList, visaIdx, 'visa'); }

function renderMentors() {
  const grid = document.getElementById('mentors-grid');
  if (!grid) return;
  grid.innerHTML = EDU_DATA.mentors.map(m => `
    <div class="bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm">
      <div class="w-12 h-12 rounded-2xl bg-azure-50 text-azure-600 font-display font-extrabold text-lg flex items-center justify-center mb-4">${m.name[0]}</div>
      <h3 class="font-display font-bold text-lg text-cobalt-950">${m.name}</h3>
      <p class="text-xs font-semibold text-azure-600 mt-0.5">${m.role}</p>
      <p class="text-xs sm:text-sm text-slatecopy mt-3 leading-relaxed">${m.bio}</p>
    </div>
  `).join('');
}

function renderFeaturedUnis() {
  const grid = document.getElementById('featured-unis-grid');
  if (!grid) return;
  grid.innerHTML = EDU_DATA.universities.slice(0, 6).map(u => `
    <div onclick="selectCourseForApply('${u.name.replace(/'/g, "\\'")}', 'Study Abroad Consultation')" class="cursor-pointer bg-ice/60 hover:bg-white rounded-3xl border border-coolborder hover:border-azure-400 p-5 shadow-cool-sm transition-all flex flex-col justify-between gap-4">
      <div>
        <span class="inline-block px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 font-display font-bold text-[11px]">${u.country} &bull; ${u.city}</span>
        <h3 class="font-display font-bold text-base text-cobalt-950 mt-2.5">${u.name}</h3>
        <p class="text-xs text-slatecopy mt-1">${u.degrees.join(' • ')}</p>
      </div>
      <div class="flex items-center justify-between pt-3 border-t border-coolborder">
        <span class="text-xs font-bold text-azure-600">Select University &rarr;</span>
        ${u.video ? `<button type="button" onclick="event.stopPropagation(); openVideoModal('${u.name.replace(/'/g, "\\'")}', '${u.video}')" class="px-3 py-1 rounded-full bg-cobalt-950 text-white text-[11px] font-bold">▶ Video</button>` : ''}
      </div>
    </div>
  `).join('');
}

function renderReviews() {
  const grid = document.getElementById('reviews-grid');
  if (!grid) return;
  grid.innerHTML = EDU_DATA.studentReviews.map(r => `
    <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm flex flex-col justify-between gap-4">
      <div>
        <span class="inline-block px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 text-[11px] font-bold">Video Review</span>
        <h3 class="font-display font-bold text-base text-cobalt-950 mt-2">${r.name}</h3>
        <p class="text-xs text-slatecopy mt-1">${r.desc}</p>
      </div>
      <button type="button" onclick="openVideoModal('${r.name.replace(/'/g, "\\'")}', '${r.url}')" class="w-full py-2.5 rounded-xl bg-cobalt-950 hover:bg-azure-600 text-white font-display font-bold text-xs transition-colors">▶ Watch Video</button>
    </div>
  `).join('');
}

function renderDirectory() {
  const cBar = document.getElementById('country-filter-bar');
  const dBar = document.getElementById('degree-filter-bar');
  const mount = document.getElementById('directory-mount');
  if (!mount) return;
  const search = (document.getElementById('dir-global-search')?.value || '').toLowerCase();

  if (cBar) {
    const allCountries = [{ name: 'All', iso: '', flag: '🌍' }, ...EDU_DATA.countries];
    cBar.innerHTML = allCountries.map(c => `
      <button type="button" onclick="selectedCountry='${c.name}'; renderDirectory();" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${selectedCountry === c.name ? 'bg-cobalt-950 text-white border-cobalt-950' : 'bg-white text-slatecopy border-coolborder hover:border-azure-400'}">${renderFlagIcon(c.iso, c.name)}<span>${c.name}</span></button>
    `).join('');
  }
  if (dBar) {
    const degrees = ['All', 'Foundation', 'Bachelor', 'Masters', 'Diploma'];
    dBar.innerHTML = degrees.map(d => `
      <button type="button" onclick="selectedDegree='${d}'; renderDirectory();" class="px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${selectedDegree === d ? 'bg-azure-500 text-white border-azure-500' : 'bg-white text-slatecopy border-coolborder'}">${d}</button>
    `).join('');
  }

  const filtered = EDU_DATA.universities.filter(u => {
    const matchC = selectedCountry === 'All' || u.country === selectedCountry;
    const matchD = selectedDegree === 'All' || u.degrees.includes(selectedDegree);
    const matchS = !search || u.name.toLowerCase().includes(search) || u.country.toLowerCase().includes(search) || u.city.toLowerCase().includes(search);
    return matchC && matchD && matchS;
  });

  mount.innerHTML = filtered.length ? filtered.map(u => `
    <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm flex flex-col justify-between gap-4">
      <div>
        <span class="px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 text-[11px] font-bold">${u.country} &bull; ${u.city}</span>
        <h3 class="font-display font-bold text-base text-cobalt-950 mt-2.5">${u.name}</h3>
        <p class="text-xs text-slatecopy mt-1">${u.degrees.join(' • ')}</p>
      </div>
      <div class="flex items-center gap-2 pt-3 border-t border-coolborder">
        <button type="button" onclick="selectCourseForApply('${u.name.replace(/'/g, "\\'")}', 'Study Abroad Consultation')" class="flex-1 btn-azure py-2 rounded-xl text-xs font-bold">Apply / Consult</button>
        ${u.video ? `<button type="button" onclick="openVideoModal('${u.name.replace(/'/g, "\\'")}', '${u.video}')" class="px-3 py-2 rounded-xl bg-cobalt-950 text-white text-xs font-bold">▶ Video</button>` : ''}
      </div>
    </div>
  `).join('') : `<p class="col-span-full text-center text-sm text-slatecopy py-8">No universities matched your filter. Try selecting "All".</p>`;
}

const initEduApp = () => {
  renderMarquee();
  renderIelts();
  renderVisa();
  renderMentors();
  renderFeaturedUnis();
  renderReviews();
  setLanguage('en');

  document.getElementById('ielts-prev')?.addEventListener('click', () => { ieltsIdx = (ieltsIdx - 1 + EDU_DATA.ieltsSuccessList.length) % EDU_DATA.ieltsSuccessList.length; renderIelts(); });
  document.getElementById('ielts-next')?.addEventListener('click', () => { ieltsIdx = (ieltsIdx + 1) % EDU_DATA.ieltsSuccessList.length; renderIelts(); });
  document.getElementById('cf-prev')?.addEventListener('click', () => { visaIdx = (visaIdx - 1 + EDU_DATA.visaSuccessList.length) % EDU_DATA.visaSuccessList.length; renderVisa(); });
  document.getElementById('cf-next')?.addEventListener('click', () => { visaIdx = (visaIdx + 1) % EDU_DATA.visaSuccessList.length; renderVisa(); });

  ieltsTimer = setInterval(() => { ieltsIdx = (ieltsIdx + 1) % EDU_DATA.ieltsSuccessList.length; renderIelts(); }, 3000);
  visaTimer = setInterval(() => { visaIdx = (visaIdx + 1) % EDU_DATA.visaSuccessList.length; renderVisa(); }, 3000);

  window.closeIeltsDropdown = function () {
    const grp = document.getElementById('ielts-nav-group');
    if (grp) grp.classList.add('dropdown-force-closed');
  };
  window.EDU_DATA = EDU_DATA;
  window.I18N = I18N;
  window.renderMarquee = renderMarquee;
  window.renderIelts = renderIelts;
  window.renderVisa = renderVisa;
  window.renderMentors = renderMentors;
  window.renderFeaturedUnis = renderFeaturedUnis;
  window.renderReviews = renderReviews;
  window.renderDirectory = renderDirectory;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeVideoModal();
      closeOnlineClassPopup();
      closeAuthModal();
      closeStudentDashboard();
      if (typeof window.closeUserMenu === 'function') window.closeUserMenu();
      document.getElementById('confirm-modal')?.classList.add('hidden');
    }
  });
};

if (typeof window.__onViewsReady === 'function') {
  window.__onViewsReady(initEduApp);
} else {
  document.addEventListener('DOMContentLoaded', initEduApp);
}
