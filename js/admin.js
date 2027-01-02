(function () {
  const ADMIN_TOKEN_KEY = 'edumigration_admin_token';
  const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity auto-logout
  let adminToken = sessionStorage.getItem(ADMIN_TOKEN_KEY) || null;
  let currentAdminUser = null;
  let currentTab = 'overview';
  let studentsCache = [];
  let idleTimerId = null;

  function resetIdleTimer() {
    if (!adminToken) return;
    clearTimeout(idleTimerId);
    idleTimerId = setTimeout(() => {
      window.adminLogout('Logged out after 30 minutes of inactivity.');
    }, IDLE_TIMEOUT_MS);
  }
  ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, resetIdleTimer, { passive: true });
  });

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
    const normalized = String(isoStr).includes('T')
      ? String(isoStr)
      : String(isoStr).replace(' ', 'T') + 'Z';
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return String(isoStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function showAdminNotice(message, isError = false) {
    const el = document.getElementById('admin-toast');
    if (!el) return;
    el.textContent = message;
    el.className = isError
      ? 'p-3.5 rounded-2xl text-xs sm:text-sm font-semibold bg-rose-50 border border-rose-200 text-rose-700'
      : 'p-3.5 rounded-2xl text-xs sm:text-sm font-semibold bg-emeraldbrand-50 border border-emeraldbrand-500/30 text-emeraldbrand-600';
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 5000);
  }

  async function uploadAdminImage(file, slot) {
    if (!file) throw new Error('Please choose an image file.');
    const fd = new FormData();
    fd.append('file', file);
    const headers = {};
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    const res = await fetch(`/api/admin/upload?slot=${encodeURIComponent(slot || 'banner')}`, {
      method: 'POST',
      headers,
      body: fd
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
    return data;
  }

  async function adminFetch(path, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    let res;
    try {
      res = await fetch(`/api/admin${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal
      });
    } catch (netErr) {
      if (netErr && netErr.name === 'AbortError') {
        throw new Error('Request timed out. Please check your connection and try again.');
      }
      throw new Error('Network error: unable to reach the server.');
    } finally {
      clearTimeout(timeoutId);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        if (path !== '/login') {
          window.adminLogout(data.error || 'Session expired. Please sign in again.');
        }
      }
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function showLoginScreen(errMsg = '') {
    document.getElementById('admin-login-screen').classList.remove('hidden');
    document.getElementById('admin-force-pw-screen').classList.add('hidden');
    document.getElementById('admin-app').classList.add('hidden');
    const errEl = document.getElementById('admin-login-error');
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
  }

  function showAppShell(user) {
    currentAdminUser = user || null;
    if (user && user.must_change_password) {
      document.getElementById('admin-login-screen').classList.add('hidden');
      document.getElementById('admin-app').classList.add('hidden');
      document.getElementById('admin-force-pw-screen').classList.remove('hidden');
      resetIdleTimer();
      return;
    }
    document.getElementById('admin-login-screen').classList.add('hidden');
    document.getElementById('admin-force-pw-screen').classList.add('hidden');
    document.getElementById('admin-app').classList.remove('hidden');
    const lbl = document.getElementById('admin-user-label');
    if (lbl && user) lbl.textContent = `${user.name} (${user.role === 'owner' ? 'Owner' : 'Admin'})`;
    document.querySelectorAll('.owner-only-tab').forEach((el) => {
      el.classList.toggle('hidden', !user || user.role !== 'owner');
    });
    resetIdleTimer();
  }

  window.adminLogout = function (reason = '') {
    adminToken = null;
    currentAdminUser = null;
    clearTimeout(idleTimerId);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    showLoginScreen(reason);
  };

  window.switchAdminTab = function (tab) {
    currentTab = tab;
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      const active = btn.getAttribute('data-admin-tab') === tab;
      btn.className = active
        ? 'admin-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold bg-azure-500 text-white'
        : 'admin-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold bg-white text-cobalt-900 border border-coolborder';
    });
    loadCurrentTab();
  };

  async function loadCurrentTab() {
    const mount = document.getElementById('admin-content');
    mount.innerHTML = '<div class="bg-white rounded-2xl border border-coolborder p-8 text-center text-sm text-slatecopy">Loading...</div>';
    try {
      if (currentTab === 'overview') await renderOverview(mount);
      else if (currentTab === 'appointments') await renderAppointments(mount);
      else if (currentTab === 'resets') await renderResets(mount);
      else if (currentTab === 'students') await renderStudents(mount);
      else if (currentTab === 'media') await renderMedia(mount);
      else if (currentTab === 'settings') await renderSettings(mount);
      else if (currentTab === 'account') await renderMyPassword(mount);
      else if (currentTab === 'admins') await renderAdminAccounts(mount);
      else if (currentTab === 'logs') await renderActivityLogs(mount);
      else if (window.__adminContentTabs && window.__adminContentTabs[currentTab]) {
        await window.__adminContentTabs[currentTab](mount);
      } else {
        throw new Error('This admin section script failed to load. Please hard-refresh the page.');
      }
    } catch (err) {
      mount.innerHTML = `<div class="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-sm font-semibold text-rose-700">${escapeHtml(err.message)}</div>`;
    }
  }

  async function renderOverview(mount) {
    const { stats } = await adminFetch('/overview');
    const cards = [
      { label: 'Registered Students', value: stats.students, tab: 'students' },
      { label: 'Course Enrollments', value: stats.enrollments, tab: 'students' },
      { label: 'Mock Test Attempts', value: stats.mock_attempts, tab: 'overview' },
      { label: 'Pending Appointments', value: stats.pending_appointments, tab: 'appointments' },
      { label: 'Pending Password Resets', value: stats.pending_resets, tab: 'resets' }
    ];
    mount.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        ${cards.map((c) => `
          <button type="button" onclick="switchAdminTab('${c.tab}')" class="text-left bg-white rounded-2xl border border-coolborder p-5 shadow-cool-sm hover:border-azure-400 transition-colors">
            <p class="text-xs font-semibold text-slatecopy">${escapeHtml(c.label)}</p>
            <p class="font-display font-extrabold text-2xl text-cobalt-950 mt-2">${escapeHtml(c.value)}</p>
          </button>
        `).join('')}
      </div>
    `;
  }

  async function renderAppointments(mount) {
    const { appointments } = await adminFetch('/appointments');
    if (!appointments.length) {
      mount.innerHTML = '<div class="bg-white rounded-2xl border border-coolborder p-8 text-center text-sm text-slatecopy">No appointment requests yet.</div>';
      return;
    }
    const statuses = ['pending', 'confirmed', 'completed', 'cancelled'];
    mount.innerHTML = `
      <div class="bg-white rounded-2xl border border-coolborder shadow-cool-sm overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="bg-ice border-b border-coolborder text-cobalt-950 font-display">
            <tr>
              <th class="p-3.5">Ref</th>
              <th class="p-3.5">Name &amp; Phone</th>
              <th class="p-3.5">Interest</th>
              <th class="p-3.5">Preferred Time</th>
              <th class="p-3.5">Date</th>
              <th class="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-coolborder">
            ${appointments.map((a) => `
              <tr>
                <td class="p-3.5 font-display font-bold text-azure-600 whitespace-nowrap">${escapeHtml(a.ref_code)}</td>
                <td class="p-3.5">
                  <p class="font-bold text-cobalt-950">${escapeHtml(a.name)}</p>
                  <p class="text-xs text-slatecopy">${escapeHtml(a.phone)}</p>
                </td>
                <td class="p-3.5">
                  <p class="font-semibold">${escapeHtml(a.course_or_service)}</p>
                  <p class="text-xs text-slatecopy">${escapeHtml(a.preferred_uni)}</p>
                </td>
                <td class="p-3.5 text-xs">${escapeHtml(a.preferred_time)}</td>
                <td class="p-3.5 text-xs text-slatecopy whitespace-nowrap">${escapeHtml(formatDate(a.created_at))}</td>
                <td class="p-3.5">
                  <select onchange="updateAppointmentStatus(${Number(a.id)}, this.value)" class="rounded-lg border border-coolborder bg-ice px-2.5 py-1.5 text-xs font-bold">
                    ${statuses.map((st) => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                  </select>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  window.updateAppointmentStatus = async function (id, status) {
    try {
      await adminFetch(`/appointments/${id}`, { method: 'PATCH', body: { status } });
    } catch (err) {
      alert(err.message);
      loadCurrentTab();
    }
  };

  async function renderResets(mount) {
    const { resets } = await adminFetch('/password-resets');
    if (!resets.length) {
      mount.innerHTML = '<div class="bg-white rounded-2xl border border-coolborder p-8 text-center text-sm text-slatecopy">No password reset requests.</div>';
      return;
    }
    mount.innerHTML = `
      <div class="bg-white rounded-2xl border border-coolborder shadow-cool-sm overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="bg-ice border-b border-coolborder text-cobalt-950 font-display">
            <tr>
              <th class="p-3.5">Ref</th>
              <th class="p-3.5">Email &amp; Student</th>
              <th class="p-3.5">Phone / Note</th>
              <th class="p-3.5">Status</th>
              <th class="p-3.5">Date</th>
              <th class="p-3.5">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-coolborder">
            ${resets.map((r) => `
              <tr>
                <td class="p-3.5 font-display font-bold text-azure-600 whitespace-nowrap">${escapeHtml(r.ref_code)}</td>
                <td class="p-3.5">
                  <p class="font-bold text-cobalt-950">${escapeHtml(r.email)}</p>
                  <p class="text-xs text-slatecopy">${r.user_name ? escapeHtml(r.user_name) : 'No matching account'}</p>
                </td>
                <td class="p-3.5 text-xs">
                  <p>${escapeHtml(r.phone || '—')}</p>
                  ${r.note ? `<p class="text-slatecopy">${escapeHtml(r.note)}</p>` : ''}
                </td>
                <td class="p-3.5 text-xs font-bold uppercase">${escapeHtml(r.status)}</td>
                <td class="p-3.5 text-xs text-slatecopy whitespace-nowrap">${escapeHtml(formatDate(r.created_at))}</td>
                <td class="p-3.5 whitespace-nowrap space-x-2">
                  ${r.status === 'pending' ? `
                    <button type="button" onclick="resolveReset(${Number(r.id)})" class="px-3 py-1.5 rounded-lg bg-azure-500 hover:bg-azure-600 text-white text-xs font-bold">Generate Temp Password</button>
                    <button type="button" onclick="dismissReset(${Number(r.id)})" class="px-3 py-1.5 rounded-lg bg-ice border border-coolborder text-cobalt-900 text-xs font-bold">Dismiss</button>
                  ` : '<span class="text-xs text-slatecopy">Handled</span>'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  window.resolveReset = async function (id) {
    try {
      const data = await adminFetch(`/password-resets/${id}/resolve`, { method: 'POST' });
      const banner = document.getElementById('temp-pass-banner');
      const details = document.getElementById('temp-pass-details');
      details.innerHTML = `Ref <strong>${escapeHtml(data.ref_code)}</strong> &bull; Account: <strong>${escapeHtml(data.email)}</strong> &bull; Temporary Password: <code class="px-2 py-0.5 rounded bg-white border border-coolborder font-bold select-all">${escapeHtml(data.temporary_password)}</code> (student will be required to change it on next login).`;
      banner.classList.remove('hidden');
      await loadCurrentTab();
    } catch (err) {
      alert(err.message);
    }
  };

  window.dismissReset = async function (id) {
    try {
      await adminFetch(`/password-resets/${id}/dismiss`, { method: 'POST' });
      await loadCurrentTab();
    } catch (err) {
      alert(err.message);
    }
  };

  async function renderStudents(mount) {
    const { students } = await adminFetch('/students');
    studentsCache = students;
    mount.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p class="text-xs sm:text-sm font-bold text-cobalt-950">Total Students: ${students.length}</p>
          <input id="admin-student-search" type="search" oninput="filterAdminStudents(this.value)" placeholder="Search by name, email or phone..." class="w-full sm:w-72 rounded-xl border border-coolborder bg-white px-3.5 py-2 text-xs sm:text-sm focus:border-azure-500 focus:outline-none" />
        </div>
        <div id="admin-students-table"></div>
      </div>
    `;
    renderStudentsTable(students);
  }

  window.filterAdminStudents = function (q) {
    const term = String(q || '').trim().toLowerCase();
    const filtered = !term
      ? studentsCache
      : studentsCache.filter((s) =>
          String(s.name || '').toLowerCase().includes(term) ||
          String(s.email || '').toLowerCase().includes(term) ||
          String(s.phone || '').toLowerCase().includes(term)
        );
    renderStudentsTable(filtered);
  };

  function renderStudentsTable(list) {
    const wrap = document.getElementById('admin-students-table');
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = '<div class="bg-white rounded-2xl border border-coolborder p-8 text-center text-sm text-slatecopy">No matching students found.</div>';
      return;
    }
    wrap.innerHTML = `
      <div class="bg-white rounded-2xl border border-coolborder shadow-cool-sm overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="bg-ice border-b border-coolborder text-cobalt-950 font-display">
            <tr>
              <th class="p-3.5">Student</th>
              <th class="p-3.5">Contact</th>
              <th class="p-3.5">Target</th>
              <th class="p-3.5">Enrollments</th>
              <th class="p-3.5">Joined</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-coolborder">
            ${list.map((s) => `
              <tr>
                <td class="p-3.5">
                  <p class="font-bold text-cobalt-950">${escapeHtml(s.name)}</p>
                  <p class="text-xs text-slatecopy">${escapeHtml(s.institution || '—')}</p>
                  ${s.must_change_password ? '<span class="inline-block mt-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Temp Password Active</span>' : ''}
                </td>
                <td class="p-3.5 text-xs">
                  <p class="font-semibold">${escapeHtml(s.email)}</p>
                  <p class="text-slatecopy">${escapeHtml(s.phone || '—')}</p>
                </td>
                <td class="p-3.5 text-xs">
                  <p>${escapeHtml(s.target_country || '—')} &bull; ${escapeHtml(s.target_degree || '—')}</p>
                  <p class="text-slatecopy">Band ${escapeHtml(s.target_band || '7.0')}</p>
                </td>
                <td class="p-3.5 text-xs">
                  ${s.enrollments.length
                    ? `<div class="flex flex-wrap gap-1.5">${s.enrollments.map((e) => `<span class="px-2 py-0.5 rounded-full bg-azure-50 border border-azure-100 text-azure-600 font-semibold">${escapeHtml(e.course_title)} (${escapeHtml(e.status)})</span>`).join('')}</div>`
                    : '<span class="text-slatecopy">None</span>'}
                </td>
                <td class="p-3.5 text-xs text-slatecopy whitespace-nowrap">${escapeHtml(formatDate(s.created_at))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderMedia(mount) {
    const { items } = await adminFetch('/media');
    const logo = items.find((m) => m.slot === 'logo') || null;
    const banners = items.filter((m) => m.slot === 'banner');

    mount.innerHTML = `
      <div class="space-y-6">
        <!-- Site Logo Card -->
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Website Logo</h2>
              <p class="text-xs text-slatecopy">JPG, PNG, or WebP only (max 5 MB). If hidden or removed, the default EduMigration shield icon is shown.</p>
            </div>
            ${logo ? `
              <div class="flex items-center gap-2">
                <button type="button" onclick="toggleMediaVisibility(${Number(logo.id)}, ${!logo.is_visible})" class="px-3 py-1.5 rounded-xl border border-coolborder bg-ice text-xs font-bold">${logo.is_visible ? 'Hide Logo' : 'Show Logo'}</button>
                <button type="button" onclick="deleteMediaItem(${Number(logo.id)}, 'custom logo')" class="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Remove</button>
              </div>
            ` : ''}
          </div>
          <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div class="w-20 h-20 rounded-2xl border border-coolborder bg-ice flex items-center justify-center p-2 shrink-0 overflow-hidden">
              ${logo ? `<img src="${escapeHtml(logo.image_url)}" alt="Site Logo" class="w-full h-full object-contain" />` : '<span class="text-[11px] font-bold text-slatecopy text-center">Default SVG</span>'}
            </div>
            <form onsubmit="saveLogoUpload(event)" class="flex-1 w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input id="logo-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" required class="text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
              <button type="submit" class="btn-azure px-4 py-2.5 rounded-xl font-display font-bold text-xs shrink-0">${logo ? 'Replace Logo' : 'Upload Logo'}</button>
            </form>
          </div>
        </div>

        <!-- Add Banner Form -->
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add Homepage Banner</h2>
          <form onsubmit="createBanner(event)" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input id="ban-title" type="text" placeholder="Title (English)" class="rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
            <input id="ban-title-bn" type="text" placeholder="শিরোনাম (বাংলা)" class="rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
            <input id="ban-sub" type="text" placeholder="Subtitle (English)" class="rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
            <input id="ban-sub-bn" type="text" placeholder="উপ-শিরোনাম (বাংলা)" class="rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
            <input id="ban-link" type="url" placeholder="Optional Click Link (https://...)" class="rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
            <input id="ban-file" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" required class="text-xs self-center file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <div class="sm:col-span-2">
              <button type="submit" class="btn-azure px-5 py-2.5 rounded-xl font-display font-bold text-xs sm:text-sm">Upload &amp; Add Banner</button>
            </div>
          </form>
        </div>

        <!-- Existing Banners -->
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Homepage Banners (${banners.length})</h2>
          ${!banners.length ? '<p class="text-xs text-slatecopy">No banners uploaded yet.</p>' : `
            <div class="space-y-3">
              ${banners.map((b, idx) => `
                <div class="rounded-2xl border border-coolborder bg-ice/50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div class="flex items-center gap-4 min-w-0">
                    <img src="${escapeHtml(b.image_url)}" alt="${escapeHtml(b.title || 'Banner')}" class="w-28 h-16 rounded-xl object-cover border border-coolborder shrink-0" />
                    <div class="min-w-0">
                      <p class="font-bold text-sm text-cobalt-950 truncate">${escapeHtml(b.title || '(Untitled Banner)')} ${!b.is_visible ? '<span class="ml-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
                      <p class="text-xs text-slatecopy truncate">${escapeHtml(b.title_bn || '')}</p>
                      <p class="text-xs text-slatecopy truncate">${escapeHtml(b.subtitle || '')}</p>
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveBanner(${Number(b.id)}, -1)" class="px-2.5 py-1.5 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                    <button type="button" ${idx === banners.length - 1 ? 'disabled' : ''} onclick="moveBanner(${Number(b.id)}, 1)" class="px-2.5 py-1.5 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                    <label class="px-3 py-1.5 rounded-lg bg-white border border-coolborder text-xs font-bold cursor-pointer">
                      Replace Image
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" class="hidden" onchange="replaceBannerImage(${Number(b.id)}, this.files[0])" />
                    </label>
                    <button type="button" onclick="toggleMediaVisibility(${Number(b.id)}, ${!b.is_visible})" class="px-3 py-1.5 rounded-lg bg-white border border-coolborder text-xs font-bold">${b.is_visible ? 'Hide' : 'Show'}</button>
                    <button type="button" onclick="editEntity('banner', ${Number(b.id)})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                    <button type="button" onclick="deleteMediaItem(${Number(b.id)}, 'this banner')" class="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  window.saveLogoUpload = async function (e) {
    e.preventDefault();
    const file = document.getElementById('logo-file-input')?.files?.[0];
    try {
      const uploaded = await uploadAdminImage(file, 'logo');
      await adminFetch('/media', { method: 'POST', body: { slot: 'logo', title: 'EduMigration Logo', image_url: uploaded.url, is_visible: true } });
      showAdminNotice('Logo updated successfully.');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.createBanner = async function (e) {
    e.preventDefault();
    const file = document.getElementById('ban-file')?.files?.[0];
    try {
      const uploaded = await uploadAdminImage(file, 'banner');
      await adminFetch('/media', {
        method: 'POST',
        body: {
          slot: 'banner',
          title: document.getElementById('ban-title').value.trim(),
          title_bn: document.getElementById('ban-title-bn').value.trim(),
          subtitle: document.getElementById('ban-sub').value.trim(),
          subtitle_bn: document.getElementById('ban-sub-bn').value.trim(),
          link_url: document.getElementById('ban-link').value.trim(),
          image_url: uploaded.url,
          is_visible: true
        }
      });
      showAdminNotice('Banner uploaded and added!');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.replaceBannerImage = async function (id, file) {
    if (!file) return;
    try {
      const uploaded = await uploadAdminImage(file, 'banner');
      await adminFetch(`/media/${id}`, { method: 'PUT', body: { image_url: uploaded.url } });
      showAdminNotice('Banner image replaced.');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.toggleMediaVisibility = async function (id, visible) {
    try {
      await adminFetch(`/media/${id}`, { method: 'PUT', body: { is_visible: visible } });
      showAdminNotice(visible ? 'Item is now visible on the site.' : 'Item hidden from the site.');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.moveBanner = async function (id, dir) {
    try {
      const { items } = await adminFetch('/media');
      const banners = items.filter((m) => m.slot === 'banner');
      const idx = banners.findIndex((b) => b.id === id);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= banners.length) return;
      [banners[idx], banners[swapIdx]] = [banners[swapIdx], banners[idx]];
      await adminFetch('/media/reorder', { method: 'PATCH', body: { ids: banners.map((b) => b.id) } });
      showAdminNotice('Banner order updated.');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.deleteMediaItem = async function (id, label) {
    if (!confirm(`Are you sure you want to delete ${label}?`)) return;
    try {
      await adminFetch(`/media/${id}`, { method: 'DELETE' });
      showAdminNotice('Deleted successfully.');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  async function renderSettings(mount) {
    const { settings: s } = await adminFetch('/settings');
    function field(id, label, val, isTextarea = false) {
      return `
        <div>
          <label for="set-${id}" class="block text-xs font-bold text-cobalt-950 mb-1">${escapeHtml(label)}</label>
          ${isTextarea
            ? `<textarea id="set-${id}" rows="2" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm">${escapeHtml(val || '')}</textarea>`
            : `<input id="set-${id}" type="text" value="${escapeHtml(val || '')}" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />`}
        </div>
      `;
    }
    mount.innerHTML = `
      <form onsubmit="saveSiteSettingsForm(event)" class="space-y-6">
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Hero Section (English &amp; Bangla)</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${field('hero_badge_en', 'Badge (EN)', s.hero_badge_en)}
            ${field('hero_badge_bn', 'ব্যাজ (বাংলা)', s.hero_badge_bn)}
            ${field('hero_title_line1_en', 'Headline Line 1 (EN)', s.hero_title_line1_en)}
            ${field('hero_title_line1_bn', 'শিরোনাম লাইন ১ (বাংলা)', s.hero_title_line1_bn)}
            ${field('hero_title_line2_en', 'Headline Highlight (EN)', s.hero_title_line2_en)}
            ${field('hero_title_line2_bn', 'শিরোনাম হাইলাইট (বাংলা)', s.hero_title_line2_bn)}
            ${field('hero_desc_en', 'Description (EN)', s.hero_desc_en, true)}
            ${field('hero_desc_bn', 'বিবরণ (বাংলা)', s.hero_desc_bn, true)}
            ${field('hero_cta_1_en', 'Primary Button (EN)', s.hero_cta_1_en)}
            ${field('hero_cta_1_bn', 'প্রাইমারি বাটন (বাংলা)', s.hero_cta_1_bn)}
            ${field('hero_cta_2_en', 'Secondary Button (EN)', s.hero_cta_2_en)}
            ${field('hero_cta_2_bn', 'সেকেন্ডারি বাটন (বাংলা)', s.hero_cta_2_bn)}
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Hero Statistics</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${field('stat_1_num_en', 'Stat 1 Text (EN)', s.stat_1_num_en)}
            ${field('stat_1_num_bn', 'স্ট্যাট ১ (বাংলা)', s.stat_1_num_bn)}
            ${field('stat_2_num_en', 'Stat 2 Value (EN)', s.stat_2_num_en)}
            ${field('stat_2_num_bn', 'স্ট্যাট ২ সংখ্যা (বাংলা)', s.stat_2_num_bn)}
            ${field('stat_2_lbl_en', 'Stat 2 Label (EN)', s.stat_2_lbl_en)}
            ${field('stat_2_lbl_bn', 'স্ট্যাট ২ লেবেল (বাংলা)', s.stat_2_lbl_bn)}
            ${field('stat_3_num_en', 'Stat 3 Value (EN)', s.stat_3_num_en)}
            ${field('stat_3_num_bn', 'স্ট্যাট ৩ সংখ্যা (বাংলা)', s.stat_3_num_bn)}
            ${field('stat_3_lbl_en', 'Stat 3 Label (EN)', s.stat_3_lbl_en)}
            ${field('stat_3_lbl_bn', 'স্ট্যাট ৩ লেবেল (বাংলা)', s.stat_3_lbl_bn)}
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">3-Step Journey</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${field('proc_heading_en', 'Section Heading (EN)', s.proc_heading_en)}
            ${field('proc_heading_bn', 'সেকশন শিরোনাম (বাংলা)', s.proc_heading_bn)}
            ${field('step_1_title_en', 'Step 1 Title (EN)', s.step_1_title_en)}
            ${field('step_1_title_bn', 'ধাপ ১ শিরোনাম (বাংলা)', s.step_1_title_bn)}
            ${field('step_1_desc_en', 'Step 1 Description (EN)', s.step_1_desc_en, true)}
            ${field('step_1_desc_bn', 'ধাপ ১ বিবরণ (বাংলা)', s.step_1_desc_bn, true)}
            ${field('step_2_title_en', 'Step 2 Title (EN)', s.step_2_title_en)}
            ${field('step_2_title_bn', 'ধাপ ২ শিরোনাম (বাংলা)', s.step_2_title_bn)}
            ${field('step_2_desc_en', 'Step 2 Description (EN)', s.step_2_desc_en, true)}
            ${field('step_2_desc_bn', 'ধাপ ২ বিবরণ (বাংলা)', s.step_2_desc_bn, true)}
            ${field('step_3_title_en', 'Step 3 Title (EN)', s.step_3_title_en)}
            ${field('step_3_title_bn', 'ধাপ ৩ শিরোনাম (বাংলা)', s.step_3_title_bn)}
            ${field('step_3_desc_en', 'Step 3 Description (EN)', s.step_3_desc_en, true)}
            ${field('step_3_desc_bn', 'ধাপ ৩ বিবরণ (বাংলা)', s.step_3_desc_bn, true)}
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Contact Details &amp; Social Links</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${field('phone_primary', 'Primary Phone', s.phone_primary)}
            ${field('phone_secondary', 'Secondary Phone', s.phone_secondary)}
            ${field('whatsapp_number', 'WhatsApp Number (digits with country code)', s.whatsapp_number)}
            ${field('contact_email', 'Contact Email', s.contact_email)}
            ${field('office_hours_en', 'Office Hours (EN)', s.office_hours_en)}
            ${field('office_hours_bn', 'অফিস সময় (বাংলা)', s.office_hours_bn)}
            ${field('office_address_en', 'Office Address (EN)', s.office_address_en)}
            ${field('office_address_bn', 'অফিস ঠিকানা (বাংলা)', s.office_address_bn)}
            ${field('facebook_url', 'Facebook Page URL', s.facebook_url)}
            ${field('instagram_url', 'Instagram URL', s.instagram_url)}
          </div>
        </div>

        <div class="sticky bottom-4 flex justify-end">
          <button type="submit" class="btn-azure px-6 py-3 rounded-2xl font-display font-bold text-sm shadow-cool-lg">Save All Site Text &amp; Links</button>
        </div>
      </form>
    `;
  }

  window.saveSiteSettingsForm = async function (e) {
    e.preventDefault();
    const payload = {};
    document.querySelectorAll('[id^="set-"]').forEach((el) => {
      payload[el.id.replace(/^set-/, '')] = el.value;
    });
    try {
      await adminFetch('/settings', { method: 'PUT', body: payload });
      showAdminNotice('Site text, stats, steps, and contact links saved!');
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  async function renderMyPassword(mount) {
    mount.innerHTML = `
      <div class="max-w-lg bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
        <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Change My Password</h2>
        <p class="text-xs text-slatecopy">Changing your password will automatically log out all other active sessions for your account.</p>
        <form onsubmit="changeOwnAdminPassword(event)" class="space-y-3">
          <input id="own-pw-cur" type="password" required placeholder="Current Password *" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
          <input id="own-pw-new" type="password" required minlength="8" placeholder="New Password (min 8 chars) *" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
          <input id="own-pw-conf" type="password" required minlength="8" placeholder="Confirm New Password *" class="w-full rounded-xl border border-coolborder bg-ice/60 px-3.5 py-2.5 text-sm" />
          <button type="submit" class="btn-azure px-5 py-2.5 rounded-xl font-display font-bold text-xs sm:text-sm">Update My Password</button>
        </form>
      </div>
    `;
  }

  window.changeOwnAdminPassword = async function (e) {
    e.preventDefault();
    const cur = document.getElementById('own-pw-cur').value;
    const next = document.getElementById('own-pw-new').value;
    const conf = document.getElementById('own-pw-conf').value;
    if (next !== conf) {
      showAdminNotice('New passwords do not match.', true);
      return;
    }
    try {
      const data = await adminFetch('/change-password', {
        method: 'POST',
        body: { current_password: cur, new_password: next }
      });
      adminToken = data.token;
      sessionStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
      showAdminNotice(data.message);
      e.target.reset();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  async function renderAdminAccounts(mount) {
    const { admins } = await adminFetch('/admins');
    mount.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add New Admin / Owner</h2>
          <p class="text-xs text-slatecopy">A random temporary password will be generated and shown once. They must change it on their first login.</p>
          <form onsubmit="createAdminAccount(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input id="na-name" required placeholder="Full Name *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="na-email" type="email" required placeholder="Email Address *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <select id="na-role" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm font-bold">
              <option value="admin">Admin</option>
              <option value="owner">Owner</option>
            </select>
            <button type="submit" class="btn-azure px-4 py-2 rounded-xl text-xs font-bold">Create Account</button>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder shadow-cool-sm overflow-x-auto">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead class="bg-ice border-b border-coolborder text-cobalt-950 font-display">
              <tr>
                <th class="p-3.5">Account</th>
                <th class="p-3.5">Role</th>
                <th class="p-3.5">Status</th>
                <th class="p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-coolborder">
              ${admins.map((a) => `
                <tr>
                  <td class="p-3.5">
                    <p class="font-bold text-cobalt-950">${escapeHtml(a.name)}</p>
                    <p class="text-xs text-slatecopy">${escapeHtml(a.email)}</p>
                  </td>
                  <td class="p-3.5">
                    <select onchange="changeAdminRole(${Number(a.id)}, this.value)" class="rounded-lg border border-coolborder bg-ice px-2.5 py-1 text-xs font-bold">
                      <option value="admin" ${a.role === 'admin' ? 'selected' : ''}>Admin</option>
                      <option value="owner" ${a.role === 'owner' ? 'selected' : ''}>Owner</option>
                    </select>
                  </td>
                  <td class="p-3.5 text-xs font-bold">
                    ${a.is_active ? '<span class="text-emeraldbrand-600">Active</span>' : '<span class="text-rose-600">Disabled</span>'}
                    ${a.must_change_password ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Temp PW</span>' : ''}
                  </td>
                  <td class="p-3.5 whitespace-nowrap space-x-2">
                    <button type="button" onclick="editEntity('account', ${Number(a.id)})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                    <button type="button" onclick="resetAdminAccountPw(${Number(a.id)}, '${escapeHtml(String(a.email).replace(/['\\]/g, ''))}')" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Reset Password</button>
                    <button type="button" onclick="toggleAdminActive(${Number(a.id)}, ${!a.is_active}, '${escapeHtml(String(a.email).replace(/['\\]/g, ''))}')" class="px-2.5 py-1 rounded-lg ${a.is_active ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emeraldbrand-50 border-emeraldbrand-500/30 text-emeraldbrand-600'} border text-xs font-bold">${a.is_active ? 'Disable' : 'Re-enable'}</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.createAdminAccount = async function (e) {
    e.preventDefault();
    try {
      const data = await adminFetch('/admins', {
        method: 'POST',
        body: {
          name: document.getElementById('na-name').value.trim(),
          email: document.getElementById('na-email').value.trim(),
          role: document.getElementById('na-role').value
        }
      });
      const banner = document.getElementById('temp-pass-banner');
      const details = document.getElementById('temp-pass-details');
      details.innerHTML = `New ${escapeHtml(data.admin.role)} <strong>${escapeHtml(data.admin.email)}</strong> &bull; Temporary Password: <code class="px-2 py-0.5 rounded bg-white border border-coolborder font-bold select-all">${escapeHtml(data.temporary_password)}</code> (must be changed on first login).`;
      banner.classList.remove('hidden');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.resetAdminAccountPw = async function (id, email) {
    if (!confirm(`Reset password for ${email} and log out their active sessions?`)) return;
    try {
      const data = await adminFetch(`/admins/${id}/reset-password`, { method: 'POST' });
      const banner = document.getElementById('temp-pass-banner');
      const details = document.getElementById('temp-pass-details');
      details.innerHTML = `Password reset for <strong>${escapeHtml(data.email)}</strong> &bull; Temporary Password: <code class="px-2 py-0.5 rounded bg-white border border-coolborder font-bold select-all">${escapeHtml(data.temporary_password)}</code>`;
      banner.classList.remove('hidden');
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
    }
  };

  window.toggleAdminActive = async function (id, nextActive, email) {
    if (!confirm(`${nextActive ? 'Re-enable' : 'Disable and log out'} ${email}?`)) return;
    try {
      const data = await adminFetch(`/admins/${id}/status`, { method: 'PATCH', body: { is_active: nextActive } });
      showAdminNotice(data.message);
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
      loadCurrentTab();
    }
  };

  window.changeAdminRole = async function (id, role) {
    try {
      const data = await adminFetch(`/admins/${id}/role`, { method: 'PATCH', body: { role } });
      showAdminNotice(data.message);
      loadCurrentTab();
    } catch (err) {
      showAdminNotice(err.message, true);
      loadCurrentTab();
    }
  };

  async function renderActivityLogs(mount) {
    const { logs } = await adminFetch('/activity-logs');
    if (!logs.length) {
      mount.innerHTML = '<div class="bg-white rounded-2xl border border-coolborder p-8 text-center text-sm text-slatecopy">No activity recorded yet.</div>';
      return;
    }
    mount.innerHTML = `
      <div class="bg-white rounded-2xl border border-coolborder shadow-cool-sm overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="bg-ice border-b border-coolborder text-cobalt-950 font-display">
            <tr>
              <th class="p-3.5">When</th>
              <th class="p-3.5">Who</th>
              <th class="p-3.5">Action</th>
              <th class="p-3.5">Target / Details</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-coolborder">
            ${logs.map((l) => `
              <tr>
                <td class="p-3.5 text-xs text-slatecopy whitespace-nowrap">${escapeHtml(l.created_at)}</td>
                <td class="p-3.5 text-xs font-bold">${escapeHtml(l.actor_email)} <span class="text-slatecopy font-normal">(${escapeHtml(l.actor_role)})</span></td>
                <td class="p-3.5 text-xs font-display font-bold text-azure-600">${escapeHtml(l.action)}</td>
                <td class="p-3.5 text-xs text-slatecopy">${escapeHtml(l.target)} ${l.details ? '— ' + escapeHtml(l.details) : ''}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  document.getElementById('admin-force-pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cur = document.getElementById('afp-current').value;
    const next = document.getElementById('afp-new').value;
    const conf = document.getElementById('afp-confirm').value;
    const errEl = document.getElementById('admin-force-pw-err');
    if (next !== conf) {
      errEl.textContent = 'New passwords do not match.';
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');
    try {
      const data = await adminFetch('/change-password', {
        method: 'POST',
        body: { current_password: cur, new_password: next }
      });
      adminToken = data.token;
      sessionStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
      showAppShell(data.user);
      switchAdminTab('overview');
      showAdminNotice('Password updated! Welcome to the Admin Panel.');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value.trim();
    const password = document.getElementById('admin-password').value;
    const btn = document.getElementById('admin-login-btn');
    btn.disabled = true;
    try {
      const data = await adminFetch('/login', { method: 'POST', body: { email, password } });
      adminToken = data.token;
      sessionStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
      showAppShell(data.user);
      switchAdminTab('overview');
    } catch (err) {
      showLoginScreen(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  window.__adminApi = {
    adminFetch,
    uploadAdminImage,
    showAdminNotice,
    escapeHtml,
    loadCurrentTab
  };

  (async function init() {
    if (!adminToken) {
      showLoginScreen('');
      return;
    }
    try {
      const { user } = await adminFetch('/me');
      showAppShell(user);
      switchAdminTab('overview');
    } catch (_err) {
      showLoginScreen('');
    }
  })();
})();
