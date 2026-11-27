export const DEFAULT_LANGUAGE = 'en';
export const LANGUAGE_STORAGE_KEY = 'origintrace_language';

export const SUPPORTED_LANGUAGES = [
  {
    code: 'en',
    htmlLang: 'en',
    intlLocale: 'en-IN',
    nativeName: 'English',
    englishName: 'English',
    shortBadge: 'EN',
  },
  {
    code: 'te',
    htmlLang: 'te',
    intlLocale: 'te-IN',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    shortBadge: 'తె',
  },
  {
    code: 'hi',
    htmlLang: 'hi',
    intlLocale: 'hi-IN',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    shortBadge: 'हि',
  },
  {
    code: 'ta',
    htmlLang: 'ta',
    intlLocale: 'ta-IN',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    shortBadge: 'த',
  },
  {
    code: 'kn',
    htmlLang: 'kn',
    intlLocale: 'kn-IN',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    shortBadge: 'ಕ',
  },
  {
    code: 'ml',
    htmlLang: 'ml',
    intlLocale: 'ml-IN',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    shortBadge: 'മ',
  },
  {
    code: 'bn',
    htmlLang: 'bn',
    intlLocale: 'bn-IN',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    shortBadge: 'বা',
  },
  {
    code: 'mr',
    htmlLang: 'mr',
    intlLocale: 'mr-IN',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    shortBadge: 'म',
  },
];

export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export function isSupportedLanguage(code) {
  return SUPPORTED_LANGUAGE_CODES.includes(String(code || '').trim().toLowerCase());
}

export function normalizeLanguage(code) {
  const clean = String(code || '').trim().toLowerCase();
  return isSupportedLanguage(clean) ? clean : DEFAULT_LANGUAGE;
}

export function getLanguageConfig(code) {
  const normalized = normalizeLanguage(code);
  return SUPPORTED_LANGUAGES.find((l) => l.code === normalized) || SUPPORTED_LANGUAGES[0];
}
