(function () {
  const { adminFetch, uploadAdminImage, showAdminNotice, escapeHtml, loadCurrentTab } = window.__adminApi;

  async function reorderList(endpoint, items, id, dir) {
    const idx = items.findIndex((x) => x.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= items.length) return;
    [items[idx], items[swap]] = [items[swap], items[idx]];
    await adminFetch(endpoint, { method: 'PATCH', body: { ids: items.map((x) => x.id) } });
    showAdminNotice('Order updated.');
    loadCurrentTab();
  }

  // =========================================================================
  // TAB: SUCCESS STORIES (IELTS + VISA)
  // =========================================================================
  async function renderStories(mount) {
    const [ieltsRes, visaRes] = await Promise.all([
      adminFetch('/ielts-stories'),
      adminFetch('/visa-stories')
    ]);
    const ielts = ieltsRes.items || [];
    const visa = visaRes.items || [];

    mount.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add IELTS Success Story</h2>
          <form onsubmit="addIeltsStory(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input id="is-name" required placeholder="Student Name *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="is-band" required placeholder="Band (e.g. 8.0) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="is-course" placeholder="Course (e.g. IELTS Premium)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="is-track" placeholder="Track (e.g. IELTS Academic · 2026)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="is-badge" placeholder="Badge (e.g. CD Mock Test Series)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="is-video" placeholder="YouTube link (optional)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="is-file" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" class="text-xs self-center file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <textarea id="is-quote" rows="2" placeholder="Student Quote" class="sm:col-span-3 rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm"></textarea>
            <div class="sm:col-span-3"><button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Add IELTS Story</button></div>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">IELTS Stories (${ielts.length})</h3>
          ${ielts.map((s, idx) => `
            <div class="rounded-2xl border border-coolborder bg-ice/50 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                ${s.img_url ? `<img src="${escapeHtml(s.img_url)}" class="w-16 h-12 rounded-xl object-cover border border-coolborder shrink-0" />` : ''}
                <div class="min-w-0">
                  <p class="font-bold text-sm text-cobalt-950">${escapeHtml(s.name)} — Band ${escapeHtml(s.band)} ${!s.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
                  <p class="text-xs text-slatecopy truncate">${escapeHtml(s.quote)}</p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/ielts-stories', 'ielts-stories/reorder', ${s.id}, -1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === ielts.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/ielts-stories', 'ielts-stories/reorder', ${s.id}, 1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <label class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold cursor-pointer">Image<input type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" onchange="replaceEntityImage('/ielts-stories/${s.id}', 'img_url', 'story', this.files[0])" /></label>
                <button type="button" onclick="toggleEntityVisible('/ielts-stories/${s.id}', ${!s.is_visible})" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold">${s.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('ielts-stories', ${s.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/ielts-stories/${s.id}', '${jsText(s.name)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add Visa Success Story</h2>
          <form onsubmit="addVisaStory(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input id="vs-name" required placeholder="Student Name *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="vs-country" required placeholder="Country (e.g. UK) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="vs-uni" required placeholder="University *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="vs-degree" placeholder="Degree (e.g. BBA Hons)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="vs-badge" placeholder="Badge (e.g. Fast-Track Offer)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="vs-video" placeholder="YouTube link (optional)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="vs-file" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" class="text-xs self-center file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <textarea id="vs-quote" rows="2" placeholder="Student Quote" class="sm:col-span-3 rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm"></textarea>
            <div class="sm:col-span-3"><button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Add Visa Story</button></div>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">Visa Stories (${visa.length})</h3>
          ${visa.map((s, idx) => `
            <div class="rounded-2xl border border-coolborder bg-ice/50 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                ${s.img_url ? `<img src="${escapeHtml(s.img_url)}" class="w-16 h-12 rounded-xl object-cover border border-coolborder shrink-0" />` : ''}
                <div class="min-w-0">
                  <p class="font-bold text-sm text-cobalt-950">${escapeHtml(s.name)} — ${escapeHtml(s.country)} (${escapeHtml(s.uni)}) ${!s.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
                  <p class="text-xs text-slatecopy truncate">${escapeHtml(s.quote)}</p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/visa-stories', 'visa-stories/reorder', ${s.id}, -1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === visa.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/visa-stories', 'visa-stories/reorder', ${s.id}, 1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <label class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold cursor-pointer">Image<input type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" onchange="replaceEntityImage('/visa-stories/${s.id}', 'img_url', 'story', this.files[0])" /></label>
                <button type="button" onclick="toggleEntityVisible('/visa-stories/${s.id}', ${!s.is_visible})" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold">${s.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('visa-stories', ${s.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/visa-stories/${s.id}', '${jsText(s.name)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TAB: MENTORS & REVIEWS
  // =========================================================================
  async function renderMentorsAndReviews(mount) {
    const [mRes, rRes] = await Promise.all([adminFetch('/mentors'), adminFetch('/reviews')]);
    const mentors = mRes.items || [];
    const reviews = rRes.items || [];

    mount.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add Mentor</h2>
          <form onsubmit="addMentor(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input id="mn-name" required placeholder="Mentor Name *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="mn-role" required placeholder="Role / Title *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="mn-file" type="file" accept=".jpg,.jpeg,.png,.webp" class="text-xs self-center file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <textarea id="mn-bio" rows="2" placeholder="Short Bio" class="sm:col-span-3 rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm"></textarea>
            <div class="sm:col-span-3"><button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Add Mentor</button></div>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">Mentors (${mentors.length})</h3>
          ${mentors.map((m, idx) => `
            <div class="rounded-2xl border border-coolborder bg-ice/50 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                ${m.image_url ? `<img src="${escapeHtml(m.image_url)}" class="w-12 h-12 rounded-xl object-cover border border-coolborder shrink-0" />` : `<div class="w-12 h-12 rounded-xl bg-azure-50 text-azure-600 font-bold flex items-center justify-center shrink-0">${escapeHtml(m.initials || m.name[0])}</div>`}
                <div class="min-w-0">
                  <p class="font-bold text-sm text-cobalt-950">${escapeHtml(m.name)} — ${escapeHtml(m.role)} ${!m.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
                  <p class="text-xs text-slatecopy truncate">${escapeHtml(m.bio)}</p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/mentors', 'mentors/reorder', ${m.id}, -1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === mentors.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/mentors', 'mentors/reorder', ${m.id}, 1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <label class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold cursor-pointer">Photo<input type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" onchange="replaceEntityImage('/mentors/${m.id}', 'image_url', 'mentor', this.files[0])" /></label>
                <button type="button" onclick="toggleEntityVisible('/mentors/${m.id}', ${!m.is_visible})" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold">${m.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('mentors', ${m.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/mentors/${m.id}', '${jsText(m.name)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add Student Video Review</h2>
          <form onsubmit="addReview(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input id="rv-name" required placeholder="Title (e.g. University of Malaya) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="rv-url" required placeholder="YouTube URL *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="rv-file" type="file" accept=".jpg,.jpeg,.png,.webp" class="text-xs self-center file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <input id="rv-desc" placeholder="Short Description" class="sm:col-span-3 rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <div class="sm:col-span-3"><button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Add Review</button></div>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">Student Reviews (${reviews.length})</h3>
          ${reviews.map((r, idx) => `
            <div class="rounded-2xl border border-coolborder bg-ice/50 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                ${r.image_url ? `<img src="${escapeHtml(r.image_url)}" class="w-16 h-12 rounded-xl object-cover border border-coolborder shrink-0" />` : ''}
                <div class="min-w-0">
                  <p class="font-bold text-sm text-cobalt-950">${escapeHtml(r.name)} ${!r.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
                  <p class="text-xs text-slatecopy truncate">${escapeHtml(r.desc)} &bull; ${escapeHtml(r.url)}</p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/reviews', 'reviews/reorder', ${r.id}, -1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === reviews.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/reviews', 'reviews/reorder', ${r.id}, 1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <label class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold cursor-pointer">Thumb<input type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" onchange="replaceEntityImage('/reviews/${r.id}', 'image_url', 'review', this.files[0])" /></label>
                <button type="button" onclick="toggleEntityVisible('/reviews/${r.id}', ${!r.is_visible})" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold">${r.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('reviews', ${r.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/reviews/${r.id}', '${jsText(r.name)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TAB: UNIVERSITIES & COUNTRIES
  // =========================================================================
  async function renderUnisAndCountries(mount) {
    const [uRes, cRes] = await Promise.all([adminFetch('/universities'), adminFetch('/countries')]);
    const unis = uRes.items || [];
    const countries = cRes.items || [];

    mount.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add University</h2>
          <form onsubmit="addUniversity(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input id="un-name" required placeholder="University Name *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="un-country" required placeholder="Country (e.g. UK, Malaysia) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="un-city" placeholder="City" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="un-degrees" placeholder="Degrees (comma separated: Bachelor, Masters)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="un-video" placeholder="Optional YouTube URL" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="un-file" type="file" accept=".jpg,.jpeg,.png,.webp" class="text-xs self-center file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <div class="sm:col-span-3"><button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Add University</button></div>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">Universities (${unis.length})</h3>
          ${unis.map((u, idx) => `
            <div class="rounded-2xl border border-coolborder bg-ice/50 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                ${u.image_url ? `<img src="${escapeHtml(u.image_url)}" class="w-14 h-10 rounded-xl object-cover border border-coolborder shrink-0" />` : ''}
                <div class="min-w-0">
                  <p class="font-bold text-sm text-cobalt-950">${escapeHtml(u.name)} ${!u.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
                  <p class="text-xs text-slatecopy">${escapeHtml(u.country)} &bull; ${escapeHtml(u.city)} &bull; ${escapeHtml((u.degrees || []).join(', '))}</p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/universities', 'universities/reorder', ${u.id}, -1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === unis.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/universities', 'universities/reorder', ${u.id}, 1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <label class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold cursor-pointer">Photo<input type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" onchange="replaceEntityImage('/universities/${u.id}', 'image_url', 'university', this.files[0])" /></label>
                <button type="button" onclick="toggleEntityVisible('/universities/${u.id}', ${!u.is_visible})" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold">${u.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('universities', ${u.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/universities/${u.id}', '${jsText(u.name)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add Destination Country</h2>
          <form onsubmit="addCountry(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input id="cn-name" required placeholder="Country Name (e.g. Germany) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cn-iso" required placeholder="2-letter ISO (e.g. de) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cn-flag" placeholder="Emoji Flag (e.g. 🇩🇪)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <button type="submit" class="btn-azure px-5 py-2 rounded-xl text-xs font-bold">Add Country</button>
          </form>
        </div>

        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-3">
          <h3 class="font-display font-bold text-base text-cobalt-950">Countries (${countries.length})</h3>
          ${countries.map((c, idx) => `
            <div class="rounded-2xl border border-coolborder bg-ice/50 p-3 flex items-center justify-between gap-3">
              <p class="font-bold text-sm text-cobalt-950">${escapeHtml(c.flag)} ${escapeHtml(c.name)} <span class="text-xs text-slatecopy">(${escapeHtml(c.iso)})</span> ${!c.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</p>
              <div class="flex items-center gap-2">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/countries', 'countries/reorder', ${c.id}, -1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === countries.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/countries', 'countries/reorder', ${c.id}, 1)" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <button type="button" onclick="toggleEntityVisible('/countries/${c.id}', ${!c.is_visible})" class="px-2.5 py-1 rounded-lg bg-white border border-coolborder text-xs font-bold">${c.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('countries', ${c.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/countries/${c.id}', '${jsText(c.name)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TAB: COURSES, MODULES, LESSONS & ASSIGNMENTS
  // =========================================================================
  async function renderCourses(mount) {
    const { items: courses } = await adminFetch('/courses');
    mount.innerHTML = `
      <div class="space-y-6">
        <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
          <h2 class="font-display font-bold text-base sm:text-lg text-cobalt-950">Add New Course</h2>
          <form onsubmit="addCourse(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input id="cr-title" required placeholder="Course Title *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cr-cat" placeholder="Category (e.g. IELTS Preparation)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cr-price" placeholder="Price Label (e.g. ৳12,000)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cr-dur" placeholder="Duration (e.g. 8 Weeks)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cr-sched" placeholder="Schedule (e.g. Sat/Mon/Wed)" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm" />
            <input id="cr-file" type="file" accept=".jpg,.jpeg,.png,.webp" class="text-xs self-center file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-azure-50 file:text-azure-600 file:font-bold" />
            <textarea id="cr-desc" rows="2" placeholder="Short Description" class="sm:col-span-3 rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm"></textarea>
            <div class="sm:col-span-3"><button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Create Course</button></div>
          </form>
        </div>

        ${courses.map((c, idx) => `
          <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                ${c.image_url ? `<img src="${escapeHtml(c.image_url)}" class="w-16 h-12 rounded-xl object-cover border border-coolborder shrink-0" />` : ''}
                <div>
                  <h3 class="font-display font-bold text-base sm:text-lg text-cobalt-950">${escapeHtml(c.title)} ${!c.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</h3>
                  <p class="text-xs text-slatecopy">${escapeHtml(c.category)} &bull; ${escapeHtml(c.duration)} &bull; ${escapeHtml(c.price_label)}</p>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" ${idx === 0 ? 'disabled' : ''} onclick="moveContentItem('/courses', 'courses/reorder', ${c.id}, -1)" class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder text-xs font-bold disabled:opacity-40">↑</button>
                <button type="button" ${idx === courses.length - 1 ? 'disabled' : ''} onclick="moveContentItem('/courses', 'courses/reorder', ${c.id}, 1)" class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder text-xs font-bold disabled:opacity-40">↓</button>
                <label class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder text-xs font-bold cursor-pointer">Image<input type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" onchange="replaceEntityImage('/courses/${c.id}', 'image_url', 'course', this.files[0])" /></label>
                <button type="button" onclick="toggleEntityVisible('/courses/${c.id}', ${!c.is_visible})" class="px-2.5 py-1 rounded-lg bg-ice border border-coolborder text-xs font-bold">${c.is_visible ? 'Hide' : 'Show'}</button>
                <button type="button" onclick="editEntity('courses', ${c.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/courses/${c.id}', '${jsText(c.title)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Delete Course</button>
              </div>
            </div>

            <div class="border-t border-coolborder pt-3 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs font-bold text-cobalt-950">Modules &amp; Lessons (${(c.modules || []).length} modules)</p>
                <form onsubmit="addModule(event, ${c.id})" class="flex gap-2">
                  <input id="mod-title-${c.id}" required placeholder="New Module Title" class="rounded-lg border border-coolborder bg-ice/60 px-2.5 py-1 text-xs" />
                  <button type="submit" class="px-3 py-1 rounded-lg bg-azure-500 text-white text-xs font-bold">+ Module</button>
                </form>
              </div>
              ${(c.modules || []).map((m) => `
                <div class="rounded-xl border border-coolborder bg-ice/50 p-3 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <p class="font-bold text-xs sm:text-sm text-cobalt-950">${escapeHtml(m.title)}</p>
                    <button type="button" onclick="editEntity('modules', ${m.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/modules/${m.id}', 'module ${jsText(m.title)}')" class="text-[11px] font-bold text-rose-600">Delete Module</button>
                  </div>
                  <ul class="space-y-1 text-xs">
                    ${(m.lessons || []).map((l) => `
                      <li class="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-coolborder">
                        <span>${escapeHtml(l.title)} <span class="text-slatecopy">(${escapeHtml(l.lesson_type)}, ${l.duration_min}m)</span></span>
                        <button type="button" onclick="editEntity('lessons', ${l.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/lessons/${l.id}', 'lesson ${jsText(l.title)}')" class="text-rose-600 font-bold">Delete</button>
                      </li>
                    `).join('')}
                  </ul>
                  <form onsubmit="addLesson(event, ${m.id})" class="flex flex-wrap gap-2 pt-1">
                    <input id="les-title-${m.id}" required placeholder="New Lesson Title" class="flex-1 min-w-[160px] rounded-lg border border-coolborder bg-white px-2.5 py-1 text-xs" />
                    <input id="les-url-${m.id}" placeholder="Resource URL (optional)" class="flex-1 min-w-[140px] rounded-lg border border-coolborder bg-white px-2.5 py-1 text-xs" />
                    <button type="submit" class="px-3 py-1 rounded-lg bg-cobalt-950 text-white text-xs font-bold">+ Lesson</button>
                  </form>
                </div>
              `).join('')}
            </div>

            <div class="border-t border-coolborder pt-3 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs font-bold text-cobalt-950">Assignments (${(c.assignments || []).length})</p>
                <form onsubmit="addAssignment(event, ${c.id})" class="flex flex-wrap gap-2">
                  <input id="asg-title-${c.id}" required placeholder="Assignment Title" class="rounded-lg border border-coolborder bg-ice/60 px-2.5 py-1 text-xs" />
                  <input id="asg-inst-${c.id}" required placeholder="Instructions" class="rounded-lg border border-coolborder bg-ice/60 px-2.5 py-1 text-xs" />
                  <button type="submit" class="px-3 py-1 rounded-lg bg-azure-500 text-white text-xs font-bold">+ Assignment</button>
                </form>
              </div>
              ${(c.assignments || []).map((a) => `
                <div class="flex items-center justify-between gap-2 text-xs bg-ice/60 rounded-lg px-3 py-1.5 border border-coolborder">
                  <span><strong>${escapeHtml(a.title)}</strong> — ${escapeHtml(a.instructions)}</span>
                  <button type="button" onclick="editEntity('assignments', ${a.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/assignments/${a.id}', 'assignment ${jsText(a.title)}')" class="text-rose-600 font-bold shrink-0">Delete</button>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // =========================================================================
  // TAB: MOCK TESTS & QUESTIONS
  // =========================================================================
  async function renderMockTests(mount) {
    const { items: tests } = await adminFetch('/mock-tests');
    mount.innerHTML = `
      <div class="space-y-6">
        ${tests.map((t) => `
          <div class="bg-white rounded-2xl border border-coolborder p-5 sm:p-6 shadow-cool-sm space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 class="font-display font-bold text-base sm:text-lg text-cobalt-950">${escapeHtml(t.title)} (${escapeHtml(t.test_type)}) ${!t.is_visible ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Hidden</span>' : ''}</h3>
                <p class="text-xs text-slatecopy">${t.duration_minutes} mins &bull; ${(t.questions || []).length} questions</p>
              </div>
              <button type="button" onclick="editEntity('mock-tests', ${t.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="toggleEntityVisible('/mock-tests/${t.id}', ${!t.is_visible})" class="px-3 py-1.5 rounded-xl bg-ice border border-coolborder text-xs font-bold self-start">${t.is_visible ? 'Hide Test' : 'Show Test'}</button>
            </div>
            ${t.test_type !== 'writing' ? `
              <div class="space-y-2">
                ${(t.questions || []).map((q, qIdx) => `
                  <div class="rounded-xl border border-coolborder bg-ice/50 p-3 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p class="font-bold text-cobalt-950">${qIdx + 1}. ${escapeHtml(q.prompt)}</p>
                      <p class="text-slatecopy mt-0.5">Options: ${escapeHtml((q.options || []).join(' | '))} &bull; <strong>Answer:</strong> ${escapeHtml(q.correct_answer)}</p>
                    </div>
                    <button type="button" onclick="editEntity('mock-questions', ${q.id})" class="px-2.5 py-1 rounded-lg bg-azure-50 border border-azure-100 text-azure-600 text-xs font-bold">Edit</button>
                <button type="button" onclick="deleteEntity('/mock-questions/${q.id}', 'this question')" class="text-rose-600 font-bold shrink-0">Delete</button>
                  </div>
                `).join('')}
              </div>
              <form onsubmit="addMockQuestion(event, ${t.id})" class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-coolborder">
                <input id="mq-prompt-${t.id}" required placeholder="Question Prompt *" class="sm:col-span-2 rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-xs" />
                <input id="mq-opts-${t.id}" required placeholder="Options separated by | (e.g. A|B|C|D) *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-xs" />
                <input id="mq-ans-${t.id}" required placeholder="Exact Correct Option *" class="rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-xs" />
                <div class="sm:col-span-2"><button type="submit" class="btn-azure px-4 py-2 rounded-xl text-xs font-bold">+ Add Question</button></div>
              </form>
            ` : '<p class="text-xs text-slatecopy">Writing prompt is evaluated automatically by the IELTS Task 2 rubric.</p>'}
          </div>
        `).join('')}
      </div>
    `;
  }

  // =========================================================================
  // EDIT FORM (shared by every item)
  // =========================================================================
  const SIZES = { story: '800 × 1000 (portrait)', mentor: '800 × 1000 (portrait)', review: '800 × 450', university: '800 × 500', course: '800 × 500', banner: '1600 × 600', logo: '512 × 512' };
  const jsText = (v) => escapeHtml(String(v || '').replace(/['"\\\r\n]/g, ' '));

  const f = (key, label, type = 'text', required = false) => ({ key, label, type, required });
  const storyImage = { key: 'img_url', slot: 'story' };
  const byId = (list, id) => (list || []).find((x) => Number(x.id) === Number(id));
  const simple = (path, fields, image) => ({ list: path, find: (r, id) => byId(r.items, id), path, fields, image });
  const inCourses = (pick) => (r, id) => byId((r.items || []).flatMap(pick), id);

  const EDITORS = {
    'ielts-stories': simple('/ielts-stories', [f('name', 'Student name', 'text', true), f('band', 'Band score', 'text', true), f('course', 'Course'), f('track', 'Track'), f('badge', 'Badge'), f('quote', 'Quote', 'area'), f('video_url', 'YouTube link')], storyImage),
    'visa-stories': simple('/visa-stories', [f('name', 'Student name', 'text', true), f('country', 'Country', 'text', true), f('uni', 'University', 'text', true), f('degree', 'Degree'), f('year', 'Year'), f('badge', 'Badge'), f('quote', 'Quote', 'area'), f('video_url', 'YouTube link')], storyImage),
    mentors: simple('/mentors', [f('name', 'Name', 'text', true), f('role', 'Role', 'text', true), f('specialty', 'Specialty'), f('experience', 'Experience'), f('bio', 'Bio', 'area')], { key: 'image_url', slot: 'mentor' }),
    reviews: simple('/reviews', [f('name', 'Title', 'text', true), f('desc', 'Description', 'area'), f('url', 'YouTube link', 'text', true)], { key: 'image_url', slot: 'review' }),
    universities: simple('/universities', [f('name', 'Name', 'text', true), f('country', 'Country', 'text', true), f('city', 'City'), f('degrees', 'Degrees (comma separated)'), f('video_url', 'YouTube link'), f('is_featured', 'Featured', 'check')], { key: 'image_url', slot: 'university' }),
    countries: simple('/countries', [f('name', 'Name', 'text', true), f('iso', '2-letter ISO code', 'text', true), f('flag', 'Flag emoji')]),
    courses: simple('/courses', [f('title', 'Course name', 'text', true), f('title_bn', 'কোর্সের নাম (বাংলা)'), f('fee_bdt', 'Price (BDT)', 'number'), f('total_classes', 'Total classes'), f('assessments_info', 'Assessments'), f('workshops_info', 'Workshops'), f('mock_tests_info', 'Mock tests'), f('extra_features', 'Extra features (one per line)', 'area'), f('category', 'Category'), f('level', 'Level'), f('duration', 'Duration'), f('schedule', 'Schedule'), f('short_desc', 'Short description', 'area'), f('short_desc_bn', 'সংক্ষিপ্ত বিবরণ (বাংলা)', 'area'), f('overview', 'Overview', 'area'), f('online_enrollment', 'Online enrollment', 'check')], { key: 'image_url', slot: 'course' }),
    modules: { list: '/courses', path: '/modules', find: inCourses((c) => c.modules || []), fields: [f('title', 'Module title', 'text', true), f('description', 'Description', 'area')] },
    lessons: { list: '/courses', path: '/lessons', find: inCourses((c) => (c.modules || []).flatMap((m) => m.lessons || [])), fields: [f('title', 'Lesson title', 'text', true), f('lesson_type', 'Type'), f('duration_min', 'Minutes', 'number'), f('resource_url', 'Resource link'), f('summary', 'Summary', 'area')] },
    assignments: { list: '/courses', path: '/assignments', find: inCourses((c) => c.assignments || []), fields: [f('title', 'Title', 'text', true), f('instructions', 'Instructions', 'area', true), f('due_label', 'Due'), f('max_score', 'Max score', 'number')] },
    'mock-tests': simple('/mock-tests', [f('title', 'Title', 'text', true), f('subtitle', 'Subtitle'), f('description', 'Description', 'area'), f('duration_minutes', 'Minutes', 'number'), f('context_title', 'Passage title'), f('context_text', 'Passage text', 'area')]),
    'mock-questions': { list: '/mock-tests', path: '/mock-questions', find: (r, id) => byId((r.items || []).flatMap((t) => t.questions || []), id), fields: [f('section_label', 'Section'), f('prompt', 'Question', 'area', true), f('options', 'Options (separate with |)', 'text', true), f('correct_answer', 'Correct option', 'text', true), f('explanation', 'Explanation', 'area')] },
    banner: { list: '/media', path: '/media', find: (r, id) => byId(r.items, id), fields: [f('title', 'Title (English)'), f('title_bn', 'শিরোনাম (বাংলা)'), f('subtitle', 'Subtitle (English)'), f('subtitle_bn', 'উপ-শিরোনাম (বাংলা)'), f('link_url', 'Link')], image: { key: 'image_url', slot: 'banner' } },
    account: { list: '/admins', path: '/admins', method: 'PATCH', find: (r, id) => byId(r.admins, id), fields: [f('name', 'Name', 'text', true), f('email', 'Email', 'email', true)] }
  };

  const inputCls = 'w-full rounded-xl border border-coolborder bg-ice/60 px-3 py-2 text-sm';

  window.editEntity = async (kind, id) => {
    const cfg = EDITORS[kind];
    let item;
    try {
      item = cfg.find(await adminFetch(cfg.list), id);
    } catch (err) { showAdminNotice(err.message, true); return; }
    if (!item) { showAdminNotice('This item no longer exists.', true); return; }

    const value = (key) => {
      if (key === 'options') return (item.options || []).join(' | ');
      if (key === 'degrees') return (item.degrees || []).join(', ');
      if (key === 'extra_features') return (item.extra_features || []).join('\n');
      return item[key] ?? '';
    };
    const control = (x) => {
      const req = x.required ? 'required' : '';
      if (x.type === 'check') return `<label class="flex items-center gap-2 text-sm font-bold"><input name="${x.key}" type="checkbox" ${item[x.key] ? 'checked' : ''} /> ${escapeHtml(x.label)}</label>`;
      const input = x.type === 'area'
        ? `<textarea name="${x.key}" rows="3" ${req} class="${inputCls}">${escapeHtml(value(x.key))}</textarea>`
        : `<input name="${x.key}" type="${x.type}" ${req} value="${escapeHtml(value(x.key))}" class="${inputCls}" />`;
      return `<label class="block text-xs font-bold space-y-1">${escapeHtml(x.label)}${input}</label>`;
    };
    const img = cfg.image;
    const photo = img ? `
      <div class="text-xs font-bold space-y-1">Photo (recommended ${SIZES[img.slot]})
        <img data-preview src="${escapeHtml(item[img.key] || '')}" alt="" class="max-h-40 rounded-xl ${item[img.key] ? '' : 'hidden'}" />
        <input name="photo" type="file" accept=".jpg,.jpeg,.png,.webp" class="text-xs" />
        ${item[img.key] && kind !== 'banner' ? '<label class="flex items-center gap-2"><input name="remove_photo" type="checkbox" /> Remove photo</label>' : ''}
      </div>` : '';

    const box = document.createElement('div');
    box.className = 'fixed inset-0 z-[100] bg-cobalt-950/70 flex items-center justify-center p-3';
    box.innerHTML = `
      <form class="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-5 space-y-3">
        <h2 class="font-display font-bold text-lg text-cobalt-950">Edit</h2>
        ${cfg.fields.map(control).join('')}${photo}
        <p data-error class="text-sm font-bold text-rose-600"></p>
        <div class="flex gap-2">
          <button type="submit" class="btn-azure px-5 py-2.5 rounded-xl text-xs font-bold">Save</button>
          <button type="button" data-cancel class="px-5 py-2.5 rounded-xl border border-coolborder text-xs font-bold">Cancel</button>
        </div>
      </form>`;
    document.body.appendChild(box);
    const form = box.querySelector('form');
    box.querySelector('[data-cancel]').onclick = () => box.remove();
    form.elements.photo?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      const preview = box.querySelector('[data-preview]');
      if (file) { preview.src = URL.createObjectURL(file); preview.classList.remove('hidden'); }
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        const body = {};
        cfg.fields.forEach((x) => {
          const el = form.elements.namedItem(x.key);
          body[x.key] = x.type === 'check' ? el.checked : el.value;
        });
        const file = form.elements.photo?.files?.[0];
        if (file) body[img.key] = (await uploadAdminImage(file, img.slot)).url;
        else if (form.elements.remove_photo?.checked) body[img.key] = '';
        await adminFetch(`${cfg.path}/${item.id}`, { method: cfg.method || 'PUT', body });
        box.remove();
        showAdminNotice('Saved.');
        loadCurrentTab();
      } catch (err) {
        box.querySelector('[data-error]').textContent = err.message;
        submit.disabled = false;
      }
    };
  };

  // Size hint and preview under every "add" photo field.
  function addPhotoHints(mount) {
    const slots = { 'is-file': 'story', 'vs-file': 'story', 'mn-file': 'mentor', 'rv-file': 'review', 'un-file': 'university', 'cr-file': 'course', 'ban-file': 'banner', 'logo-file-input': 'logo' };
    mount.querySelectorAll('input[type="file"]').forEach((input) => {
      if (!slots[input.id] || input.dataset.hinted) return;
      input.dataset.hinted = '1';
      const wrap = document.createElement('div');
      wrap.className = 'text-[11px] text-slatecopy';
      wrap.innerHTML = `Recommended ${SIZES[slots[input.id]]}<img alt="" class="hidden max-h-24 rounded-lg mt-1" />`;
      input.after(wrap);
      input.addEventListener('change', () => {
        const preview = wrap.querySelector('img');
        if (input.files[0]) { preview.src = URL.createObjectURL(input.files[0]); preview.classList.remove('hidden'); }
      });
    });
  }
  const adminMount = document.querySelector('[data-admin-tab]') ? document.body : null;
  if (adminMount) new MutationObserver(() => addPhotoHints(adminMount)).observe(adminMount, { childList: true, subtree: true });

  // Global action handlers
  window.moveContentItem = async (listPath, reorderPath, id, dir) => {
    try {
      const res = await adminFetch(listPath);
      await reorderList(`/${reorderPath}`, res.items || [], id, dir);
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.toggleEntityVisible = async (path, visible) => {
    try {
      await adminFetch(path, { method: 'PUT', body: { is_visible: visible } });
      showAdminNotice(visible ? 'Shown on public site.' : 'Hidden from public site.');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.deleteEntity = async (path, label) => {
    if (!confirm(`Are you sure you want to delete ${label}?`)) return;
    try {
      await adminFetch(path, { method: 'DELETE' });
      showAdminNotice('Deleted successfully.');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.replaceEntityImage = async (path, fieldName, slot, file) => {
    if (!file) return;
    try {
      const up = await uploadAdminImage(file, slot);
      await adminFetch(path, { method: 'PUT', body: { [fieldName]: up.url } });
      showAdminNotice('Image updated!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addIeltsStory = async (e) => {
    e.preventDefault();
    try {
      let img_url = '';
      const f = document.getElementById('is-file')?.files?.[0];
      if (f) img_url = (await uploadAdminImage(f, 'story')).url;
      await adminFetch('/ielts-stories', {
        method: 'POST',
        body: {
          name: document.getElementById('is-name').value,
          band: document.getElementById('is-band').value,
          course: document.getElementById('is-course').value,
          track: document.getElementById('is-track').value,
          badge: document.getElementById('is-badge').value,
          quote: document.getElementById('is-quote').value,
          img_url,
          video_url: document.getElementById('is-video').value
        }
      });
      showAdminNotice('IELTS story added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addVisaStory = async (e) => {
    e.preventDefault();
    try {
      let img_url = '';
      const f = document.getElementById('vs-file')?.files?.[0];
      if (f) img_url = (await uploadAdminImage(f, 'story')).url;
      await adminFetch('/visa-stories', {
        method: 'POST',
        body: {
          name: document.getElementById('vs-name').value,
          country: document.getElementById('vs-country').value,
          uni: document.getElementById('vs-uni').value,
          degree: document.getElementById('vs-degree').value,
          badge: document.getElementById('vs-badge').value,
          quote: document.getElementById('vs-quote').value,
          img_url,
          video_url: document.getElementById('vs-video').value
        }
      });
      showAdminNotice('Visa story added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addMentor = async (e) => {
    e.preventDefault();
    try {
      let image_url = '';
      const f = document.getElementById('mn-file')?.files?.[0];
      if (f) image_url = (await uploadAdminImage(f, 'mentor')).url;
      await adminFetch('/mentors', {
        method: 'POST',
        body: { name: document.getElementById('mn-name').value, role: document.getElementById('mn-role').value, bio: document.getElementById('mn-bio').value, image_url }
      });
      showAdminNotice('Mentor added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addReview = async (e) => {
    e.preventDefault();
    try {
      let image_url = '';
      const f = document.getElementById('rv-file')?.files?.[0];
      if (f) image_url = (await uploadAdminImage(f, 'review')).url;
      await adminFetch('/reviews', {
        method: 'POST',
        body: { name: document.getElementById('rv-name').value, url: document.getElementById('rv-url').value, desc: document.getElementById('rv-desc').value, image_url }
      });
      showAdminNotice('Review added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addUniversity = async (e) => {
    e.preventDefault();
    try {
      let image_url = '';
      const f = document.getElementById('un-file')?.files?.[0];
      if (f) image_url = (await uploadAdminImage(f, 'university')).url;
      await adminFetch('/universities', {
        method: 'POST',
        body: {
          name: document.getElementById('un-name').value,
          country: document.getElementById('un-country').value,
          city: document.getElementById('un-city').value,
          degrees: document.getElementById('un-degrees').value,
          video_url: document.getElementById('un-video').value,
          image_url
        }
      });
      showAdminNotice('University added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addCountry = async (e) => {
    e.preventDefault();
    try {
      await adminFetch('/countries', {
        method: 'POST',
        body: { name: document.getElementById('cn-name').value, iso: document.getElementById('cn-iso').value, flag: document.getElementById('cn-flag').value }
      });
      showAdminNotice('Country added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addCourse = async (e) => {
    e.preventDefault();
    try {
      let image_url = '';
      const f = document.getElementById('cr-file')?.files?.[0];
      if (f) image_url = (await uploadAdminImage(f, 'course')).url;
      await adminFetch('/courses', {
        method: 'POST',
        body: {
          title: document.getElementById('cr-title').value,
          category: document.getElementById('cr-cat').value,
          price_label: document.getElementById('cr-price').value,
          duration: document.getElementById('cr-dur').value,
          schedule: document.getElementById('cr-sched').value,
          short_desc: document.getElementById('cr-desc').value,
          image_url
        }
      });
      showAdminNotice('Course created!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addModule = async (e, courseId) => {
    e.preventDefault();
    try {
      await adminFetch(`/courses/${courseId}/modules`, { method: 'POST', body: { title: document.getElementById(`mod-title-${courseId}`).value } });
      showAdminNotice('Module added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addLesson = async (e, moduleId) => {
    e.preventDefault();
    try {
      await adminFetch(`/modules/${moduleId}/lessons`, {
        method: 'POST',
        body: { title: document.getElementById(`les-title-${moduleId}`).value, resource_url: document.getElementById(`les-url-${moduleId}`).value }
      });
      showAdminNotice('Lesson added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addAssignment = async (e, courseId) => {
    e.preventDefault();
    try {
      await adminFetch(`/courses/${courseId}/assignments`, {
        method: 'POST',
        body: { title: document.getElementById(`asg-title-${courseId}`).value, instructions: document.getElementById(`asg-inst-${courseId}`).value }
      });
      showAdminNotice('Assignment added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.addMockQuestion = async (e, testId) => {
    e.preventDefault();
    try {
      await adminFetch(`/mock-tests/${testId}/questions`, {
        method: 'POST',
        body: {
          prompt: document.getElementById(`mq-prompt-${testId}`).value,
          options: document.getElementById(`mq-opts-${testId}`).value,
          correct_answer: document.getElementById(`mq-ans-${testId}`).value
        }
      });
      showAdminNotice('Question added!');
      loadCurrentTab();
    } catch (err) { showAdminNotice(err.message, true); }
  };

  window.__adminContentTabs = {
    stories: renderStories,
    mentors: renderMentorsAndReviews,
    unis: renderUnisAndCountries,
    courses: renderCourses,
    mocks: renderMockTests
  };
})();
