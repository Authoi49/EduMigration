import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';

let authInstance = null;
let initPromise = null;

async function ensureFirebaseAuth() {
  if (authInstance) return authInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const res = await fetch('/api/auth/config');
    if (!res.ok) {
      throw new Error('Unable to load authentication configuration.');
    }
    const data = await res.json();
    const cfg = data?.firebaseConfig;
    if (!cfg || !cfg.projectId || !cfg.apiKey) {
      throw new Error('Firebase configuration is missing.');
    }
    const app = getApps().length ? getApp() : initializeApp(cfg);
    authInstance = getAuth(app);
    return authInstance;
  })();

  return initPromise;
}

window.firebaseAuthReady = async function () {
  try {
    const auth = await ensureFirebaseAuth();
    await auth.authStateReady();
    return auth.currentUser;
  } catch (_err) {
    return null;
  }
};

window.getFirebaseIdToken = async function () {
  try {
    const auth = await ensureFirebaseAuth();
    await auth.authStateReady();
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch (_err) {
    return null;
  }
};

window.firebaseSignInWithGoogle = async function () {
  const auth = await ensureFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return { user: cred.user, idToken };
};

window.firebaseSignOut = async function () {
  try {
    const auth = await ensureFirebaseAuth();
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch (_err) {
    // Ignore sign-out errors if Firebase wasn't initialized
  }
};

ensureFirebaseAuth()
  .then((auth) => {
    onAuthStateChanged(auth, (fbUser) => {
      if (typeof window.__handleFirebaseAuthState === 'function') {
        window.__handleFirebaseAuthState(fbUser);
      }
    });
  })
  .catch(() => {
    // Non-fatal: email/password auth still works
  });
