    let __motionObserver = null;

    function wireSpotlightCards(root = document) {
      root.querySelectorAll('.spotlight-card').forEach((card) => {
        if (card.dataset.spotlightBound) return;
        card.dataset.spotlightBound = '1';
        card.addEventListener('pointermove', (e) => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
          card.style.setProperty('--my', `${e.clientY - rect.top}px`);
        });
      });
    }

    function observeMotionItems(root = document) {
      const items = root.querySelectorAll('.motion-reveal, .motion-reveal-group');
      if (!items.length) return;
      if (!('IntersectionObserver' in window)) {
        items.forEach((el) => el.classList.add('is-in-view'));
        return;
      }
      if (!__motionObserver) {
        __motionObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-in-view');
                __motionObserver.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
        );
      }
      const vh = window.innerHeight || document.documentElement.clientHeight;
      items.forEach((el) => {
        if (el.classList.contains('is-in-view')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.94 && rect.bottom > 0) {
          el.classList.add('is-in-view');
        } else {
          __motionObserver.observe(el);
        }
      });
    }

    function initPremiumMotion() {
      wireSpotlightCards(document);
      observeMotionItems(document);
    }

    function renderMentors() {
      const grid = document.getElementById('mentors-grid');
      if (!grid) return;
      const list = EDU_DATA.mentors || [];
      grid.innerHTML = list.map((m, idx) => `
        <button type="button" onclick="openMentorPopup(${idx})" class="motion-reveal spotlight-card mentor-card text-left bg-white rounded-3xl border border-coolborder p-4 shadow-cool-sm flex flex-col justify-start" style="--reveal-delay: ${idx * 120}ms;">
          <div class="w-full aspect-[4/5] rounded-2xl bg-azure-50 text-azure-600 font-display font-extrabold text-6xl flex items-center justify-center mb-4 overflow-hidden">
            ${m.image_url ? `<img src="${escapeUniAttr(m.image_url)}" alt="${escapeUniAttr(m.name)}" class="w-full h-full object-cover object-top" loading="lazy" />` : escapeUniAttr((m.name || 'M')[0])}
          </div>
          <h3 class="font-display font-bold text-lg text-cobalt-950">${escapeUniAttr(m.name)}</h3>
          <p class="text-xs font-semibold text-azure-600 mt-0.5">${escapeUniAttr(m.role)}</p>
        </button>
      `).join('');
      wireSpotlightCards(grid);
      requestAnimationFrame(() => observeMotionItems(grid));
    }

    // Shared popup: full, uncropped photo plus optional text.
    function openDetailPopup(image, title, lines) {
      closeDetailPopup();
      const box = document.createElement('div');
      box.id = 'detail-popup';
      box.className = 'fixed inset-0 z-[100] bg-cobalt-950/85 flex items-center justify-center p-4';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML = `
        <div class="relative bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-4">
          <button type="button" aria-label="Close" class="absolute top-3 right-3 w-9 h-9 rounded-full bg-cobalt-950 text-white text-xl leading-none">&times;</button>
          ${image ? `<img src="${escapeUniAttr(image)}" alt="${escapeUniAttr(title)}" class="w-full max-h-[65vh] object-contain rounded-2xl bg-ice" />` : ''}
          <h3 class="font-display font-bold text-xl text-cobalt-950 mt-3 pr-10">${escapeUniAttr(title)}</h3>
          ${lines.filter(Boolean).map((t) => `<p class="text-sm text-slatecopy mt-1 leading-relaxed">${escapeUniAttr(t)}</p>`).join('')}
        </div>`;
      box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('button')) closeDetailPopup(); });
      document.body.appendChild(box);
      box.querySelector('button').focus();
    }
    function closeDetailPopup() { document.getElementById('detail-popup')?.remove(); }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetailPopup(); });

    function openMentorPopup(idx) {
      const m = EDU_DATA.mentors[idx];
      if (m) openDetailPopup(m.image_url, m.name, [m.role, m.specialty, m.experience, m.bio]);
    }

    function openStoryPhoto(type, idx) {
      const x = (type === 'ielts' ? EDU_DATA.ieltsSuccessList : EDU_DATA.visaSuccessList)[idx];
      if (x) openDetailPopup(x.img, x.name, []);
    }

    function openStoryVideo(type, idx) {
      const x = (type === 'ielts' ? EDU_DATA.ieltsSuccessList : EDU_DATA.visaSuccessList)[idx];
      if (x) openVideoModal(x.name, x.video_url);
    }

    function storyThumb(item, type, i, active) {
      if (!item.img || item.img.includes('placehold.co')) return '';
      const open = active ? `event.stopPropagation(); openStoryPhoto('${type}', ${i})` : '';
      return `<button type="button" ${open ? `onclick="${open}"` : ''} class="w-28 h-32 rounded-xl overflow-hidden border border-coolborder shrink-0 bg-cobalt-950" aria-label="View photo">
        <img src="${escapeUniAttr(item.img)}" alt="${escapeUniAttr(item.name)}" class="w-full h-full object-cover object-top" loading="lazy" />
      </button>`;
    }

    function storyButton(item, type, i) {
      if (!item.video_url) return '';
      return `<button type="button" onclick="event.stopPropagation(); openStoryVideo('${type}', ${i})" class="px-3.5 py-1.5 rounded-full bg-cobalt-950 hover:bg-tealbrand text-white font-display font-bold text-[11px] inline-flex items-center gap-1 shrink-0 transition-colors">
        <span>&#9654;</span> ${type === 'ielts' ? 'IELTS Story' : 'Visa Story'}
      </button>`;
    }

    // Hide a home section and every link to it when it has nothing to show.
    function syncEmptySections() {
      const map = { 'ielts-success': 'ieltsSuccessList', success: 'visaSuccessList', mentors: 'mentors', 'student-reviews': 'studentReviews' };
      Object.entries(map).forEach(([id, key]) => {
        const empty = !(EDU_DATA[key] || []).length;
        const section = document.getElementById(id);
        if (section) section.style.display = empty ? 'none' : '';
        document.querySelectorAll(`[onclick*="'${id}'"]`).forEach((el) => {
          (el.closest('li') || el).style.display = empty ? 'none' : '';
        });
      });
    }

    let featuredUniCountry = 'All';

    const FEATURED_UNI_HIGHLIGHTS = [
      'Westcliff University',
      'Texas State University',
      'California State University, Sacramento',
      'University of Greenwich',
      'University of Hertfordshire',
      'Algoma University'
    ];

    function getFeaturedSixUnis(unis) {
      const byName = new Map(unis.map(u => [u.name, u]));
      const picked = [];
      for (const name of FEATURED_UNI_HIGHLIGHTS) {
        if (byName.has(name)) picked.push(byName.get(name));
      }
      if (picked.length < 6) {
        for (const u of unis) {
          if (picked.length >= 6) break;
          if (!picked.includes(u)) picked.push(u);
        }
      }
      return picked.slice(0, 6);
    }

    function getUniProfile(name) {
      return (EDU_DATA.universityProfiles && EDU_DATA.universityProfiles[name]) || null;
    }

    function escapeUniAttr(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function renderFeaturedUnis() {
      const grid = document.getElementById('featured-unis-grid');
      const filterBar = document.getElementById('featured-unis-filter');
      if (!grid) return;

      const unis = Array.isArray(EDU_DATA.universities) ? EDU_DATA.universities : [];
      const activeCountries = [...new Set(unis.map(u => u.country))];
      const featuredSix = getFeaturedSixUnis(unis);

      if (filterBar) {
        const tabs = ['All', ...activeCountries];
        filterBar.innerHTML = tabs.map(country => {
          const isActive = featuredUniCountry === country;
          const label = country === 'All' ? 'Featured' : country;
          const count = country === 'All' ? featuredSix.length : unis.filter(u => u.country === country).length;
          const cObj = (EDU_DATA.countries || []).find(c => c.name === country);
          return `
            <button type="button" onclick="featuredUniCountry='${country}'; renderFeaturedUnis();"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-cobalt-950 text-white border-cobalt-950 shadow-sm'
                  : 'bg-ice/70 text-cobalt-900 border-coolborder hover:bg-azure-50 hover:border-azure-400'
              }">
              ${cObj ? renderFlagIcon(cObj.iso, cObj.name) : ''}
              <span>${label}</span>
              <span class="tabular-nums opacity-75">(${count})</span>
            </button>`;
        }).join('');
      }

      const list = featuredUniCountry === 'All'
        ? featuredSix
        : unis.filter(u => u.country === featuredUniCountry);

      grid.innerHTML = list.map((u, idx) => {
        const profile = getUniProfile(u.name);
        const safeNameJs = String(u.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const safeName = escapeUniAttr(u.name);
        const safeCountry = escapeUniAttr(u.country);
        const safeCity = escapeUniAttr(u.city);
        const safeDegrees = (u.degrees || []).map(d => escapeUniAttr(d)).join(' · ');
        const safeSummary = profile ? escapeUniAttr(profile.summary) : '';
        const safeHighlights = profile ? escapeUniAttr(profile.highlights) : '';
        const safeWebsite = profile && profile.website ? escapeUniAttr(profile.website) : '';

        return `
        <article onclick="selectCourseForApply('${safeNameJs}', 'Study Abroad Consultation')" class="motion-reveal spotlight-card uni-card cursor-pointer bg-ice/50 hover:bg-white rounded-2xl border border-coolborder hover:border-azure-400 p-5 sm:p-6 shadow-cool-sm flex flex-col justify-between gap-4 transition-all" style="--reveal-delay: ${(idx % 3) * 60}ms;">
          <div class="space-y-2.5">
            <p class="text-xs font-medium text-azure-600">${safeCountry} <span aria-hidden="true">·</span> ${safeCity}</p>
            <h3 class="font-display font-bold text-base sm:text-lg text-cobalt-950 leading-snug">${safeName}</h3>
            ${safeSummary ? `<p class="text-xs sm:text-[13px] text-slatecopy leading-relaxed">${safeSummary}</p>` : ''}
            ${safeHighlights ? `<p class="text-[11px] font-semibold text-tealbrand">${safeHighlights}</p>` : ''}
            <p class="text-xs text-slatecopy/90 pt-1">${safeDegrees}</p>
          </div>
          <div class="flex items-center justify-between gap-3 pt-3 border-t border-coolborder">
            <span class="text-xs font-bold text-azure-600 inline-flex items-center gap-1 whitespace-nowrap">Apply / Consult <span class="uni-arrow">&rarr;</span></span>
            ${safeWebsite ? `<a href="${safeWebsite}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" class="text-xs font-semibold text-cobalt-900 hover:text-azure-600 transition-colors whitespace-nowrap">Official Site &nearr;</a>` : ''}
          </div>
        </article>`;
      }).join('');
      wireSpotlightCards(grid);
      requestAnimationFrame(() => observeMotionItems(grid));
    }

    function renderReviews() {
      const grid = document.getElementById('reviews-grid');
      if (!grid) return;
      grid.innerHTML = EDU_DATA.studentReviews.map((r, idx) => `
        <div class="motion-reveal spotlight-card review-card bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm flex flex-col justify-between gap-4" style="--reveal-delay: ${idx * 110}ms;">
          <div>
            <span class="review-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 text-[11px] font-bold">
              <span class="review-live-dot"></span>
              <span>Video Review</span>
            </span>
            ${r.image_url ? `<img src="${escapeUniAttr(r.image_url)}" alt="${escapeUniAttr(r.name)}" class="w-full h-32 object-cover rounded-2xl border border-coolborder mt-3" loading="lazy" />` : ''}
            <h3 class="font-display font-bold text-base text-cobalt-950 mt-2.5">${escapeUniAttr(r.name)}</h3>
            <p class="text-xs text-slatecopy mt-1 leading-relaxed">${escapeUniAttr(r.desc)}</p>
          </div>
          <button type="button" onclick="openVideoModal(EDU_DATA.studentReviews[${idx}].name, EDU_DATA.studentReviews[${idx}].url)" class="review-watch-btn w-full py-2.5 rounded-xl bg-cobalt-950 text-white font-display font-bold text-xs inline-flex items-center justify-center gap-2">
            <span class="review-play-icon" aria-hidden="true">&#9654;</span>
            <span>Watch Video</span>
          </button>
        </div>
      `).join('');
      wireSpotlightCards(grid);
      requestAnimationFrame(() => observeMotionItems(grid));
    }

