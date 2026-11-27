import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  SUPPORTED_LANGUAGE_CODES,
  getLanguageConfig,
  isSupportedLanguage,
  normalizeLanguage,
} from '../src/i18n/languages.js';
import {
  DICTIONARIES,
  formatLocaleDate,
  formatLocaleNumber,
  interpolate,
  translateEnum,
  translateKey,
} from '../src/i18n/index.js';
import {
  validateLoginForm,
  validateRegistrationForm,
} from '../src/utils/validation.js';
import { getVerificationUrl } from '../src/utils/qrUtils.js';

function collectLeafPaths(obj, prefix = '') {
  const paths = [];
  for (const [key, value] of Object.entries(obj || {})) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      paths.push({ path: fullPath, type: 'array', length: value.length, value });
    } else if (value && typeof value === 'object') {
      paths.push(...collectLeafPaths(value, fullPath));
    } else {
      paths.push({ path: fullPath, type: typeof value, value });
    }
  }
  return paths;
}

function getValueAtPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

test('Supported languages registry exposes all 8 native-script Indian & English locales', () => {
  const expectedCodes = ['en', 'te', 'hi', 'ta', 'kn', 'ml', 'bn', 'mr'];
  assert.deepEqual(SUPPORTED_LANGUAGE_CODES, expectedCodes);
  assert.equal(SUPPORTED_LANGUAGES.length, 8);
  assert.equal(LANGUAGE_STORAGE_KEY, 'origintrace_language');
  assert.equal(DEFAULT_LANGUAGE, 'en');

  const nativeMap = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code, l.nativeName]));
  assert.equal(nativeMap.en, 'English');
  assert.equal(nativeMap.te, 'తెలుగు');
  assert.equal(nativeMap.hi, 'हिन्दी');
  assert.equal(nativeMap.ta, 'தமிழ்');
  assert.equal(nativeMap.kn, 'ಕನ್ನಡ');
  assert.equal(nativeMap.ml, 'മലയാളം');
  assert.equal(nativeMap.bn, 'বাংলা');
  assert.equal(nativeMap.mr, 'मराठी');

  assert.equal(isSupportedLanguage('TE'), true);
  assert.equal(isSupportedLanguage('fr'), false);
  assert.equal(normalizeLanguage('hi'), 'hi');
  assert.equal(normalizeLanguage('xx'), 'en');
  assert.equal(getLanguageConfig('mr').intlLocale, 'mr-IN');
});

test('Complete translation key parity across all 8 language dictionaries (non-empty strings & matching arrays)', () => {
  const baseEntries = collectLeafPaths(DICTIONARIES.en);
  assert.ok(baseEntries.length > 250, `Expected >250 translation keys, got ${baseEntries.length}`);

  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    const dict = DICTIONARIES[lang];
    assert.ok(dict, `Missing dictionary for ${lang}`);

    for (const entry of baseEntries) {
      const targetVal = getValueAtPath(dict, entry.path);
      assert.notEqual(targetVal, undefined, `Missing key "${entry.path}" in locale "${lang}"`);

      if (entry.type === 'array') {
        assert.ok(Array.isArray(targetVal), `Expected array at "${entry.path}" in "${lang}"`);
        assert.equal(
          targetVal.length,
          entry.length,
          `Array length mismatch at "${entry.path}" in "${lang}"`
        );
      } else {
        assert.equal(typeof targetVal, 'string', `Expected string at "${entry.path}" in "${lang}"`);
        assert.ok(targetVal.trim().length > 0, `Empty string at "${entry.path}" in "${lang}"`);
      }
    }
  }
});

test('Non-English dictionaries contain localized native scripts across landing, dashboards, alerts, and admin', () => {
  const sampleKeys = [
    'hero.titleLead',
    'auth.loginTitle',
    'farmer.createTitle',
    'qr.scannerTitle',
    'verify.passportTitle',
    'distributor.dispatchTitle',
    'retailer.stockTitle',
    'admin.anomaliesTitle',
    'admin.overviewEyebrow',
  ];

  for (const lang of ['te', 'hi', 'ta', 'kn', 'ml', 'bn', 'mr']) {
    for (const key of sampleKeys) {
      const localized = translateKey(lang, key);
      const english = translateKey('en', key);
      assert.notEqual(
        localized,
        english,
        `Key "${key}" in "${lang}" should not remain identical to English`
      );
      assert.ok(localized.length > 0);
    }
  }
});

test('Fallback to English when key is missing in target locale and safe template interpolation', () => {
  assert.equal(translateKey('te', 'nonexistent.section.key'), 'nonexistent.section.key');
  assert.equal(interpolate('Welcome, {{name}} ({{count}})', { name: 'Ravi', count: 4 }), 'Welcome, Ravi (4)');
  assert.equal(translateKey('hi', 'farmer.welcome', { name: 'Asha' }).includes('Asha'), true);
});

test('Enum translations localize roles, batch statuses, supply-chain stages, units, severities, and anomalies across all 8 languages', () => {
  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    assert.ok(translateEnum(lang, 'roles', 'Farmer').length > 0);
    assert.ok(translateEnum(lang, 'status', 'Active').length > 0);
    assert.ok(translateEnum(lang, 'stages', 'Distributor Dispatched').length > 0);
    assert.ok(translateEnum(lang, 'units', 'kg').length > 0);
    assert.ok(translateEnum(lang, 'farmingMethods', 'Organic').length > 0);
    assert.ok(translateEnum(lang, 'severity', 'Critical').length > 0);
    assert.ok(translateEnum(lang, 'anomalyCategory', 'QUANTITY_MISMATCH').length > 0);
    assert.ok(translateEnum(lang, 'certStatus', 'Certified').length > 0);
  }
  assert.equal(translateEnum('te', 'stages', '', 'Fallback Stage'), 'Fallback Stage');
});

test('Locale date/number formatting works while preserving Batch IDs and verification URLs unchanged', () => {
  const batchId = 'ORG-2026-0042';
  const verifyUrl = getVerificationUrl(batchId);
  assert.equal(verifyUrl, 'http://localhost:5173/verify/ORG-2026-0042');

  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    const formattedDate = formatLocaleDate('2026-11-18T10:30:00Z', false, lang);
    const formattedNumber = formatLocaleNumber(1250, lang);
    const expectedIntl = new Intl.NumberFormat(getLanguageConfig(lang).intlLocale).format(1250);
    assert.ok(formattedDate && formattedDate !== '—');
    assert.equal(formattedNumber, expectedIntl);
  }
});

test('Form validation messages switch dynamically to selected Indic language', () => {
  for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'ml', 'bn', 'mr']) {
    const t = (k, p) => translateKey(lang, k, p);
    const loginErr = validateLoginForm({ email: 'bad', password: '' }, t);
    const regErr = validateRegistrationForm(
      { fullName: '', email: '', phone: '', role: 'Admin', password: '123', confirmPassword: '456' },
      t
    );
    assert.equal(loginErr.email, translateKey(lang, 'validation.emailInvalid'));
    assert.equal(loginErr.password, translateKey(lang, 'validation.passwordRequired'));
    assert.equal(regErr.fullName, translateKey(lang, 'validation.fullNameRequired'));
    assert.equal(regErr.role, translateKey(lang, 'validation.roleInvalid'));
    assert.equal(regErr.confirmPassword, translateKey(lang, 'validation.passwordsMismatch'));
  }
});

test('Language preference storage key normalizes persisted values cleanly across refresh', () => {
  const memoryStore = new Map();
  memoryStore.set(LANGUAGE_STORAGE_KEY, 'te');
  const restored = normalizeLanguage(memoryStore.get(LANGUAGE_STORAGE_KEY));
  assert.equal(restored, 'te');

  memoryStore.set(LANGUAGE_STORAGE_KEY, 'unknown-code');
  assert.equal(normalizeLanguage(memoryStore.get(LANGUAGE_STORAGE_KEY)), 'en');
});
