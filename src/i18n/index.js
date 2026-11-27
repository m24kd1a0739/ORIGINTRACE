import { en } from './locales/en.js';
import { te } from './locales/te.js';
import { hi } from './locales/hi.js';
import { ta } from './locales/ta.js';
import { kn } from './locales/kn.js';
import { ml } from './locales/ml.js';
import { bn } from './locales/bn.js';
import { mr } from './locales/mr.js';
import { getLanguageConfig, normalizeLanguage } from './languages.js';

export const DICTIONARIES = {
  en,
  te,
  hi,
  ta,
  kn,
  ml,
  bn,
  mr,
};

function resolvePath(obj, path) {
  if (!obj || !path) return undefined;
  const parts = String(path).split('.');
  let curr = obj;
  for (const part of parts) {
    if (curr === null || curr === undefined || typeof curr !== 'object') {
      return undefined;
    }
    curr = curr[part];
  }
  return curr;
}

export function interpolate(template, params) {
  if (typeof template !== 'string') return template;
  if (!params || typeof params !== 'object') return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    params[key] !== undefined && params[key] !== null ? String(params[key]) : ''
  );
}

export function translateKey(langCode, key, params) {
  const safeLang = normalizeLanguage(langCode);
  const dict = DICTIONARIES[safeLang] || en;
  const val = resolvePath(dict, key);
  if (val !== undefined) {
    return interpolate(val, params);
  }
  const fallback = resolvePath(en, key);
  if (fallback !== undefined) {
    return interpolate(fallback, params);
  }
  return key;
}

export function translateEnum(langCode, domain, value, fallback = '') {
  if (value === undefined || value === null || value === '') return fallback;
  const safeLang = normalizeLanguage(langCode);
  const dict = DICTIONARIES[safeLang] || en;
  const domainMap = dict?.enums?.[domain] || en?.enums?.[domain];
  if (domainMap && domainMap[value] !== undefined) {
    return domainMap[value];
  }
  const enDomainMap = en?.enums?.[domain];
  if (enDomainMap && enDomainMap[value] !== undefined) {
    return enDomainMap[value];
  }
  return fallback || String(value);
}

export function formatLocaleDate(value, withTime = false, langCode = 'en') {
  if (!value) {
    return translateKey(langCode, 'common.justNow');
  }

  let dateObj = null;
  if (typeof value?.toDate === 'function') {
    dateObj = value.toDate();
  } else if (value instanceof Date) {
    dateObj = value;
  } else if (typeof value === 'string') {
    dateObj = /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
  } else if (typeof value?.seconds === 'number') {
    dateObj = new Date(value.seconds * 1000);
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return '—';
  }

  const { intlLocale } = getLanguageConfig(langCode);
  return dateObj.toLocaleDateString(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatLocaleNumber(num, langCode = 'en', options = {}) {
  const parsed = Number(num);
  if (!Number.isFinite(parsed)) return String(num ?? '—');
  const { intlLocale } = getLanguageConfig(langCode);
  return new Intl.NumberFormat(intlLocale, options).format(parsed);
}
