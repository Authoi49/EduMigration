(function () {
  const ADMIN_TOKEN_KEY = 'edumigration_admin_token';
  let adminToken = sessionStorage.getItem(ADMIN_TOKEN_KEY) || null;
  let currentTab = 'overview';
  let studentsCache = [];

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

  async function adminFetch(path, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    const res = await fetch(`/api/admin${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        if (path !== '/login') {
          window.adminLogout();
        }
      }
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function showLoginScreen(errMsg = '') {
    document.getElementById('admin-login-screen').classList.remove('hidden');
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
    document.getElementById('admin-login-screen').classList.add('hidden');
    document.getElementById('admin-app').classList.remove('hidden');
    const lbl = document.getElementById('admin-user-label');
    if (lbl && user) lbl.textContent = `${user.name} (${user.email})`;
  }

  window.adminLogout = function () {
    adminToken = null;
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    showLoginScreen('');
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
