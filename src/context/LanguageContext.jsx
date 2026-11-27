import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { updateUserPreferredLanguage } from '../services/authService';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  getLanguageConfig,
  isSupportedLanguage,
  normalizeLanguage,
} from '../i18n/languages';
import {
  formatLocaleDate,
  formatLocaleNumber,
  translateEnum,
  translateKey,
} from '../i18n';

const LanguageContext = createContext(null);

function readInitialLanguage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && isSupportedLanguage(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }) {
  const { currentUser, userProfile } = useAuth();
  const [language, setLanguageState] = useState(readInitialLanguage);
  const [syncingPreference, setSyncingPreference] = useState(false);

  const langConfig = useMemo(() => getLanguageConfig(language), [language]);

  // Keep <html lang="..."> updated for screen readers & Indic typography rules
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = langConfig.htmlLang;
    }
  }, [langConfig.htmlLang]);

  // Sync from user's Firestore profile when authenticated user loads across sessions
  useEffect(() => {
    const profileLang = userProfile?.preferredLanguage;
    if (currentUser?.uid && profileLang && isSupportedLanguage(profileLang)) {
      setLanguageState(profileLang);
      try {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, profileLang);
      } catch {
        // Ignore storage error
      }
    }
  }, [currentUser?.uid, userProfile?.preferredLanguage]);

  const setLanguage = useCallback(
    async (nextCode) => {
      const normalized = normalizeLanguage(nextCode);
      setLanguageState(normalized);

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
        }
      } catch {
        // Ignore storage write error
      }

      if (currentUser?.uid) {
        setSyncingPreference(true);
        try {
          await updateUserPreferredLanguage(currentUser.uid, normalized);
        } catch {
          // Local storage remains updated even if Firestore is offline or unconfigured
        } finally {
          setSyncingPreference(false);
        }
      }
    },
    [currentUser?.uid]
  );

  const t = useCallback(
    (key, params) => translateKey(language, key, params),
    [language]
  );

  const tEnum = useCallback(
    (domain, value, fallback = '') => translateEnum(language, domain, value, fallback),
    [language]
  );

  const formatDate = useCallback(
    (value, withTime = false) => formatLocaleDate(value, withTime, language),
    [language]
  );

  const formatNumber = useCallback(
    (num, options) => formatLocaleNumber(num, language, options),
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      langConfig,
      supportedLanguages: SUPPORTED_LANGUAGES,
      setLanguage,
      syncingPreference,
      t,
      tEnum,
      formatDate,
      formatNumber,
    }),
    [language, langConfig, setLanguage, syncingPreference, t, tEnum, formatDate, formatNumber]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside a LanguageProvider.');
  }
  return ctx;
}
