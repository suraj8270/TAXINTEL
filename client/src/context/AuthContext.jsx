import { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
const GOOGLE_REDIRECT_FLAG = 'taxintel_google_redirect_pending';
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);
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
      setDbUser(data.user);
      return data.user;
    }

    throw new Error('Backend /auth/sync did not return a user profile.');
  }, []);

  useEffect(() => {
    let active = true;

    const buildFallbackUser = (fbUser, role = 'individual') => ({
      _id: fbUser.uid,
      firebaseUid: fbUser.uid,
      email: fbUser.email,
      fullName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Taxpayer',
      role,
    });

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
        try {
          await syncWithBackend(result.user, {
            fullName: result.user.displayName || result.user.email?.split('@')[0] || 'Taxpayer',
          });
        } catch {
          if (active) setDbUser(buildFallbackUser(result.user));
        } finally {
          if (active) setLoading(false);
        }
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

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setDbUser(null);
        setLoading(false);
        return;
      }

      try {
        await syncWithBackend(fbUser);
      } catch {
        if (active) setDbUser(buildFallbackUser(fbUser));
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncWithBackend]);

  const loginWithEmail = async (email, password) => {
    const cleanEmail = String(email || '').trim();
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const signedInUser = credential.user;
    setFirebaseUser(signedInUser);

    try {
      return await syncWithBackend(signedInUser);
    } catch {
      const fallbackUser = {
        _id: signedInUser.uid,
        firebaseUid: signedInUser.uid,
        email: signedInUser.email,
        fullName: signedInUser.displayName || signedInUser.email?.split('@')[0] || 'Taxpayer',
        role: 'individual',
      };
      setDbUser(fallbackUser);
      return fallbackUser;
    }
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
      setFirebaseUser(signedInUser);

      try {
        return await syncWithBackend(signedInUser, {
          fullName: signedInUser.displayName || signedInUser.email?.split('@')[0] || 'Taxpayer',
        });
      } catch {
        const fallbackUser = {
          _id: signedInUser.uid,
          firebaseUid: signedInUser.uid,
          email: signedInUser.email,
          fullName: signedInUser.displayName || signedInUser.email?.split('@')[0] || 'Taxpayer',
          role: 'individual',
        };
        setDbUser(fallbackUser);
        return fallbackUser;
      }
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

    setFirebaseUser(createdUser);

    try {
      return await syncWithBackend(createdUser, {
        fullName: cleanName,
        role: resolvedRole,
      });
    } catch {
      const fallbackUser = {
        _id: createdUser.uid,
        firebaseUid: createdUser.uid,
        email: createdUser.email,
        fullName: cleanName,
        role: resolvedRole,
      };
      setDbUser(fallbackUser);
      return fallbackUser;
    }
  };

  const updateWorkspaceRole = async (role) => {
    const allowedRoles = ['individual', 'business', 'ca'];
    if (!allowedRoles.includes(role)) {
      throw new Error('Invalid workspace role selected.');
    }

    try {
      const { data } = await api.put('/auth/role', { role });
      const resolvedUser = data?.user
        ? { ...data.user, role }
        : {
            ...(dbUser || {}),
            email: dbUser?.email || firebaseUser?.email || 'user@taxintel.local',
            fullName:
              dbUser?.fullName ||
              firebaseUser?.displayName ||
              firebaseUser?.email?.split('@')[0] ||
              'Taxpayer',
            role,
          };
      setDbUser(resolvedUser);
      return resolvedUser;
    } catch (err) {
      // Never bypass server-side role denial (e.g., non-CA trying to enter CA Portal)
      if (err?.response?.status === 403 || err?.response?.status === 400) {
        throw new Error(
          err?.response?.data?.message || 'You do not have permission to switch to this workspace.'
        );
      }
      const fallbackUser = {
        ...(dbUser || {}),
        email: dbUser?.email || firebaseUser?.email || 'user@taxintel.local',
        fullName:
          dbUser?.fullName ||
          firebaseUser?.displayName ||
          firebaseUser?.email?.split('@')[0] ||
          'Taxpayer',
        role,
      };
      setDbUser(fallbackUser);
      return fallbackUser;
    }
  };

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
        canAccessCa: Boolean(dbUser?.canAccessCa || dbUser?.role === 'ca'),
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