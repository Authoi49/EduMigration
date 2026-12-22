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

