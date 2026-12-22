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

