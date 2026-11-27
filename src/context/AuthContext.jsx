import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured, missingFirebaseEnvVars } from '../firebase/config';
import {
  fetchUserProfile,
  loginWithEmail,
  logoutFromFirebase,
  mapAuthError,
  registerWithEmail,
  sendPasswordReset,
} from '../services/authService';
import { ALL_VALID_ROLES } from '../utils/roles';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState('');
  const pendingRegistrationRef = useRef(false);

  const syncUserProfile = useCallback(async (user) => {
    if (!user) {
      setCurrentUser(null);
      setUserProfile(null);
      return null;
    }

    const profile = await fetchUserProfile(user.uid);
    if (!profile || !ALL_VALID_ROLES.includes(profile.role)) {
      setCurrentUser(user);
      setUserProfile(null);
      return null;
    }

    if (profile.accountStatus === 'Deactivated') {
      await logoutFromFirebase().catch(() => {});
      setCurrentUser(null);
      setUserProfile(null);
      setAuthError('Your account has been deactivated by an administrator.');
      return null;
    }

    setCurrentUser(user);
    setUserProfile(profile);
    return profile;
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (pendingRegistrationRef.current) {
        return;
      }

      setLoading(true);
      setAuthError('');

      try {
        if (firebaseUser) {
          const profile = await syncUserProfile(firebaseUser);
          if (!profile) {
            setAuthError(
              'Account found, but no valid role profile exists in Firestore. Please contact support.'
            );
          }
        } else {
          setCurrentUser(null);
          setUserProfile(null);
        }
      } catch (err) {
        setAuthError(mapAuthError(err));
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [syncUserProfile]);

  const register = useCallback(async (payload) => {
    setAuthError('');
    pendingRegistrationRef.current = true;
    try {
      const { user, profile } = await registerWithEmail(payload);
      setCurrentUser(user);
      setUserProfile(profile);
      return { user, profile };
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      const wrapped = new Error(message);
      wrapped.code = err?.code;
      throw wrapped;
    } finally {
      pendingRegistrationRef.current = false;
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (payload) => {
    setAuthError('');
    try {
      const { user, profile } = await loginWithEmail(payload);
      setCurrentUser(user);
      setUserProfile(profile);
      return { user, profile };
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      const wrapped = new Error(message);
      wrapped.code = err?.code;
      throw wrapped;
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError('');
    try {
      await logoutFromFirebase();
      setCurrentUser(null);
      setUserProfile(null);
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      const wrapped = new Error(message);
      wrapped.code = err?.code;
      throw wrapped;
    }
  }, []);

  const resetPassword = useCallback(async (email) => {
    setAuthError('');
    try {
      await sendPasswordReset(email);
    } catch (err) {
      const message = mapAuthError(err);
      setAuthError(message);
      const wrapped = new Error(message);
      wrapped.code = err?.code;
      throw wrapped;
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) return null;
    return syncUserProfile(auth.currentUser);
  }, [syncUserProfile]);

  const value = useMemo(
    () => ({
      currentUser,
      userProfile,
      role: userProfile?.role || null,
      loading,
      authError,
      isAuthenticated: Boolean(currentUser && userProfile?.role),
      isFirebaseConfigured,
      missingFirebaseEnvVars,
      login,
      register,
      logout,
      resetPassword,
      clearAuthError,
      refreshProfile,
    }),
    [
      currentUser,
      userProfile,
      loading,
      authError,
      login,
      register,
      logout,
      resetPassword,
      clearAuthError,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
