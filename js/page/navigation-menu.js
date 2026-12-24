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
    document.addEventListener('click', (e) => {
  const drawer = document.getElementById('mobile-menu-drawer');
  const btn = document.querySelector('[aria-label="Toggle Menu"]');
  if (!drawer || !btn) return;

  if (!drawer.contains(e.target) && !btn.contains(e.target)) {
    drawer.classList.add('hidden');
  }

  setTimeout(() => {
    const open = !drawer.classList.contains('hidden');
    btn.querySelector('path').setAttribute('d',
      open ? 'M6 6l12 12M18 6L6 18' : 'M4 6h16M4 12h16M4 18h16');
  });
}, true);

