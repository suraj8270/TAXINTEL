import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  browserPopupRedirectResolver,
  updateProfile,
  signOut,
} from 'firebase/auth';
import { auth, isSameOriginAuth } from '../services/firebase';
import api from '../services/api';

const AuthContext = createContext(null);

const MAX_FREE_GUEST_RUNS = 5;
const GUEST_STORAGE_KEY = 'taxintel_guest_runs';
const USER_CACHE_KEY = 'taxintel_user_cache';
const GOOGLE_REDIRECT_FLAG = 'taxintel_google_redirect_pending';
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function readCachedUser(uid = null) {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (uid && parsed.firebaseUid && parsed.firebaseUid !== uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  try {
    if (user) {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function buildQuickUser(fbUser, role = 'individual') {
  const cached = readCachedUser(fbUser.uid);
  if (cached) {
    return {
      ...cached,
      email: fbUser.email || cached.email,
      fullName: fbUser.displayName || cached.fullName || fbUser.email?.split('@')[0] || 'Taxpayer',
    };
  }
  return {
    _id: fbUser.uid,
    firebaseUid: fbUser.uid,
    email: fbUser.email,
    fullName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Taxpayer',
    role,
  };
}

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [dbUser, setDbUserState] = useState(() => readCachedUser());
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);
  const inFlightSyncRef = useRef(new Map());
  const roleSyncPromiseRef = useRef(Promise.resolve());
  const roleEpochRef = useRef(0);

  const setDbUser = useCallback((nextUser) => {
    setDbUserState((prev) => {
      const resolved = typeof nextUser === 'function' ? nextUser(prev) : nextUser;
      writeCachedUser(resolved);
      return resolved;
    });
  }, []);

  const [guestRunsUsed, setGuestRunsUsed] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(GUEST_STORAGE_KEY) || 0);
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });

  const syncWithBackend = useCallback(async (fbUser, overrides = {}) => {
    if (!fbUser) {
      setDbUser(null);
      return null;
    }

    // Deduplicate concurrent /auth/sync requests for the same UID
    const cacheKey = `${fbUser.uid}:${overrides.role || ''}`;
    if (inFlightSyncRef.current.has(cacheKey)) {
      return inFlightSyncRef.current.get(cacheKey);
    }

    const startedEpoch = roleEpochRef.current;

    const promise = (async () => {
      const token = await fbUser.getIdToken();
      const { data } = await api.post(
        '/auth/sync',
        {
          uid: fbUser.uid,
          email: fbUser.email,
          fullName: overrides.fullName || fbUser.displayName || '',
          role: overrides.role,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (data?.user) {
        // Never let a stale /auth/sync overwrite a newer optimistic workspace switch
        setDbUser((prev) => {
          if (roleEpochRef.current !== startedEpoch && prev?.role) {
            return { ...data.user, role: prev.role };
          }
          return data.user;
        });
        return data.user;
      }

      throw new Error('Backend /auth/sync did not return a user profile.');
    })().finally(() => {
      inFlightSyncRef.current.delete(cacheKey);
    });

    inFlightSyncRef.current.set(cacheKey, promise);
    return promise;
  }, [setDbUser]);

  useEffect(() => {
    let active = true;

    // Wake up Render free-tier backend silently before the user clicks Sign In
    api.get('/health').catch(() => {});

    // Handle Google redirect sign-in result if popup fallback was used
    getRedirectResult(auth, browserPopupRedirectResolver)
      .then(async (result) => {
        if (!active) return;

        let hadPendingRedirect = false;
        try {
          hadPendingRedirect = sessionStorage.getItem(GOOGLE_REDIRECT_FLAG) === '1';
          if (hadPendingRedirect) sessionStorage.removeItem(GOOGLE_REDIRECT_FLAG);
        } catch {
          // Ignore storage errors
        }

        if (!result?.user) {
          if (hadPendingRedirect && !auth.currentUser) {
            setAuthError(
              'Your browser blocked cross-site storage during Google redirect sign-in (common in Edge/Safari). Allow pop-ups for this site in the address bar and click Continue with Google again, or sign in with Email & Password.'
            );
          }
          return;
        }

        setAuthError('');
        setFirebaseUser(result.user);
        // Optimistic instant entry — refresh full DB profile in background
        setDbUser(buildQuickUser(result.user));
        setLoading(false);
        syncWithBackend(result.user, {
          fullName: result.user.displayName || result.user.email?.split('@')[0] || 'Taxpayer',
        }).catch(() => {});
      })
      .catch((err) => {
        try {
          sessionStorage.removeItem(GOOGLE_REDIRECT_FLAG);
        } catch {
          // Ignore storage errors
        }
        if (active && err?.code && err.code !== 'auth/no-auth-event') {
          setAuthError(err.message || 'Google redirect sign-in failed.');
        }
      });

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setDbUser(null);
        setLoading(false);
        return;
      }

      // Immediately unlock UI using cached/quick profile; sync DB silently in background
      setDbUser((prev) => (prev && prev.firebaseUid === fbUser.uid ? prev : buildQuickUser(fbUser)));
      setLoading(false);
      syncWithBackend(fbUser).catch(() => {});
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncWithBackend, setDbUser]);

  const loginWithEmail = async (email, password) => {
    const cleanEmail = String(email || '').trim();
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const signedInUser = credential.user;
    const quickUser = buildQuickUser(signedInUser);
    setFirebaseUser(signedInUser);
    setDbUser(quickUser);
    setLoading(false);
    // Sync DB profile silently in background so Workspace Selection opens instantly
    syncWithBackend(signedInUser).catch(() => {});
    return quickUser;
  };

  const loginWithGoogle = async ({ forceRedirect = false } = {}) => {
    if (forceRedirect) {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_FLAG, '1');
      } catch {
        // Ignore storage errors
      }
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
      return { redirecting: true };
    }

    try {
      const credential = await signInWithPopup(
        auth,
        googleProvider,
        browserPopupRedirectResolver
      );
      const signedInUser = credential.user;
      const quickUser = buildQuickUser(signedInUser);
      setFirebaseUser(signedInUser);
      setDbUser(quickUser);
      setLoading(false);
      // Sync DB profile silently in background so Workspace Selection opens instantly
      syncWithBackend(signedInUser, {
        fullName: signedInUser.displayName || signedInUser.email?.split('@')[0] || 'Taxpayer',
      }).catch(() => {});
      return quickUser;
    } catch (err) {
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        // Only auto-redirect when same-origin auth proxy is active; otherwise Edge/Safari drop cross-site storage
        if (isSameOriginAuth) {
          try {
            sessionStorage.setItem(GOOGLE_REDIRECT_FLAG, '1');
          } catch {
            // Ignore storage errors
          }
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return { redirecting: true };
        }
        const blockedErr = new Error(
          'Pop-up was blocked by your browser. Click the pop-up icon (or lock icon) in your address bar → Allow pop-ups for this site → click Continue with Google again.'
        );
        blockedErr.code = 'auth/popup-blocked-cross-origin';
        throw blockedErr;
      }
      throw err;
    }
  };

  const registerWithEmail = async (emailOrPayload, password, fullName = '', role = 'individual') => {
    const isObj = typeof emailOrPayload === 'object' && emailOrPayload !== null;
    const rawEmail = isObj ? emailOrPayload.email : emailOrPayload;
    const rawPassword = isObj ? emailOrPayload.password : password;
    const rawFullName = isObj ? emailOrPayload.fullName : fullName;
    const rawRole = isObj ? emailOrPayload.role : role;

    const cleanEmail = String(rawEmail || '').trim();
    const cleanName = String(rawFullName || '').trim() || cleanEmail.split('@')[0] || 'Taxpayer';
    const allowedRoles = ['individual', 'business', 'ca'];
    const resolvedRole = allowedRoles.includes(rawRole) ? rawRole : 'individual';

    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, rawPassword);
    const createdUser = credential.user;

    if (cleanName) {
      try {
        await updateProfile(createdUser, { displayName: cleanName });
      } catch {
        // Ignore profile displayName update errors
      }
    }

    const quickUser = {
      _id: createdUser.uid,
      firebaseUid: createdUser.uid,
      email: createdUser.email,
      fullName: cleanName,
      role: resolvedRole,
    };
    setFirebaseUser(createdUser);
    setDbUser(quickUser);
    setLoading(false);
    // Sync DB profile silently in background so Workspace Selection opens instantly
    syncWithBackend(createdUser, {
      fullName: cleanName,
      role: resolvedRole,
    }).catch(() => {});
    return quickUser;
  };

  const updateWorkspaceRole = async (role) => {
    const allowedRoles = ['individual', 'business', 'ca'];
    if (!allowedRoles.includes(role)) {
      throw new Error('Invalid workspace role selected.');
    }

    const previousUser = dbUser;
    const optimisticUser = {
      ...(dbUser || {}),
      email: dbUser?.email || firebaseUser?.email || 'user@taxintel.local',
      fullName:
        dbUser?.fullName ||
        firebaseUser?.displayName ||
        firebaseUser?.email?.split('@')[0] ||
        'Taxpayer',
      role,
    };

    // Optimistic instant workspace switch (0ms feel); chain after any in-flight /auth/sync so new users never hit 404
    roleEpochRef.current += 1;
    const myEpoch = roleEpochRef.current;
    setDbUser(optimisticUser);

    const pendingSyncs = Array.from(inFlightSyncRef.current.values());
    const rolePromise = (pendingSyncs.length ? Promise.allSettled(pendingSyncs) : Promise.resolve())
      .then(() => api.put('/auth/role', { role }))
      .then(({ data }) => {
        if (data?.user && roleEpochRef.current === myEpoch) {
          setDbUser((cur) => ({ ...cur, ...data.user, role: cur?.role || role }));
        }
      })
      .catch((err) => {
        if (
          roleEpochRef.current === myEpoch &&
          (err?.response?.status === 403 || err?.response?.status === 400)
        ) {
          if (previousUser) setDbUser(previousUser);
        }
      })
      .finally(() => {
        if (roleSyncPromiseRef.current === rolePromise) {
          roleSyncPromiseRef.current = Promise.resolve();
        }
      });

    roleSyncPromiseRef.current = rolePromise;
    return optimisticUser;
  };

  const waitForRoleSync = useCallback(() => roleSyncPromiseRef.current, []);

  const resetPassword = async (email) => {
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail) {
      throw new Error('Please enter your registered email address.');
    }
    await sendPasswordResetEmail(auth, cleanEmail);
  };

  const signOutUser = async () => {
    setFirebaseUser(null);
    setDbUser(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase errors so client state remains cleared
    }
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
      localStorage.removeItem(USER_CACHE_KEY);
      sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }
  };

  const incrementGuestCalcCount = () => {
    setGuestRunsUsed((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const guestRemaining = Math.max(0, MAX_FREE_GUEST_RUNS - guestRunsUsed);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        canAccessCa: true,
        authError,
        clearAuthError: () => setAuthError(''),
        loading,
        isAuthenticated: Boolean(firebaseUser && dbUser),
        syncWithBackend,
        loginWithEmail,
        loginWithGoogle,
        registerWithEmail,
        resetPassword,
        updateWorkspaceRole,
        selectRole: updateWorkspaceRole,
        waitForRoleSync,
        signOutUser,
        logout: signOutUser,
        guestRemaining,
        maxFreeGuestRuns: MAX_FREE_GUEST_RUNS,
        incrementGuestCalcCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}