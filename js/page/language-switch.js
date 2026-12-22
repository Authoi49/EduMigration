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

