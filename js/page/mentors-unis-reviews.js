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
      grid.innerHTML = EDU_DATA.mentors.map((m, idx) => `
        <div class="motion-reveal spotlight-card mentor-card bg-white rounded-3xl border border-coolborder p-6 shadow-cool-sm" style="--reveal-delay: ${idx * 120}ms;">
          <div class="mentor-avatar w-12 h-12 rounded-2xl bg-azure-50 text-azure-600 font-display font-extrabold text-lg flex items-center justify-center mb-4" style="--float-delay: ${idx * 0.65}s;">${m.name[0]}</div>
          <h3 class="font-display font-bold text-lg text-cobalt-950">${m.name}</h3>
          <p class="text-xs font-semibold text-azure-600 mt-0.5">${m.role}</p>
          <p class="text-xs sm:text-sm text-slatecopy mt-3 leading-relaxed">${m.bio}</p>
        </div>
      `).join('');
      wireSpotlightCards(grid);
      requestAnimationFrame(() => observeMotionItems(grid));
    }

    function renderFeaturedUnis() {
      const grid = document.getElementById('featured-unis-grid');
      if (!grid) return;
      grid.innerHTML = EDU_DATA.universities.slice(0, 6).map((u, idx) => `
        <div onclick="selectCourseForApply('${u.name.replace(/'/g, "\\'")}', 'Study Abroad Consultation')" class="motion-reveal spotlight-card uni-card cursor-pointer bg-ice/60 hover:bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm flex flex-col justify-between gap-4" style="--reveal-delay: ${(idx % 3) * 100 + Math.floor(idx / 3) * 120}ms;">
          <div>
            <span class="inline-block px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 font-display font-bold text-[11px]">${u.country} &bull; ${u.city}</span>
            <h3 class="font-display font-bold text-base text-cobalt-950 mt-2.5">${u.name}</h3>
            <p class="text-xs text-slatecopy mt-1">${u.degrees.join(' • ')}</p>
          </div>
          <div class="flex items-center justify-between pt-3 border-t border-coolborder">
            <span class="text-xs font-bold text-azure-600 inline-flex items-center gap-1">Select University <span class="uni-arrow">&rarr;</span></span>
            ${u.video ? `<button type="button" onclick="event.stopPropagation(); openVideoModal('${u.name.replace(/'/g, "\\'")}', '${u.video}')" class="uni-video-btn px-3 py-1 rounded-full bg-cobalt-950 text-white text-[11px] font-bold">▶ Video</button>` : ''}
          </div>
        </div>
      `).join('');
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
            <h3 class="font-display font-bold text-base text-cobalt-950 mt-2.5">${r.name}</h3>
            <p class="text-xs text-slatecopy mt-1 leading-relaxed">${r.desc}</p>
          </div>
          <button type="button" onclick="openVideoModal('${r.name.replace(/'/g, "\\'")}', '${r.url}')" class="review-watch-btn w-full py-2.5 rounded-xl bg-cobalt-950 text-white font-display font-bold text-xs inline-flex items-center justify-center gap-2">
            <span class="review-play-icon" aria-hidden="true">&#9654;</span>
            <span>Watch Video</span>
          </button>
        </div>
      `).join('');
      wireSpotlightCards(grid);
      requestAnimationFrame(() => observeMotionItems(grid));
    }

