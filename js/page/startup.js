    document.addEventListener('DOMContentLoaded', () => {
      renderMarquee();
      renderIelts();
      renderVisa();
      renderMentors();
      renderFeaturedUnis();
      renderReviews();
      syncEmptySections();
      initPremiumMotion();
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
      window.initPremiumMotion = initPremiumMotion;

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeVideoModal();
          closeOnlineClassPopup();
          closeAuthModal();
          closeStudentDashboard();
          document.getElementById('confirm-modal')?.classList.add('hidden');
        }
      });
    });
