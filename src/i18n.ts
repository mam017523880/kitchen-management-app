import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Language } from './types';

import enCommon from './locales/en/common.json';
import enAuth from './locales/en/authentication.json';
import enDash from './locales/en/dashboard.json';
import enCheck from './locales/en/checklist.json';
import enNotif from './locales/en/notifications.json';

import bnCommon from './locales/bn/common.json';
import bnAuth from './locales/bn/authentication.json';
import bnDash from './locales/bn/dashboard.json';
import bnCheck from './locales/bn/checklist.json';
import bnNotif from './locales/bn/notifications.json';

import arCommon from './locales/ar/common.json';
import arAuth from './locales/ar/authentication.json';
import arDash from './locales/ar/dashboard.json';
import arCheck from './locales/ar/checklist.json';
import arNotif from './locales/ar/notifications.json';

export const SUPPORTED_LANGUAGES: Array<{ code: Language; label: string; dir: 'ltr' | 'rtl' }> = [
  { code: 'bn', label: 'বাংলা', dir: 'ltr' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
];

export const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    dashboard: enDash,
    checklist: enCheck,
    notifications: enNotif,
  },
  bn: {
    common: bnCommon,
    auth: bnAuth,
    dashboard: bnDash,
    checklist: bnCheck,
    notifications: bnNotif,
  },
  ar: {
    common: arCommon,
    auth: arAuth,
    dashboard: arDash,
    checklist: arCheck,
    notifications: arNotif,
  },
} as const;

export function applyDocumentLanguage(lang: Language): void {
  if (typeof document === 'undefined') return;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
}

export function getLocaleTag(lang: Language): string {
  switch (lang) {
    case 'bn':
      return 'bn-BD';
    case 'ar':
      return 'ar-SA';
    default:
      return 'en-US';
  }
}

const storedLang =
  typeof window !== 'undefined'
    ? (window.localStorage.getItem('km_lang') as Language | null)
    : null;
const initialLang: Language =
  storedLang === 'bn' || storedLang === 'en' || storedLang === 'ar' ? storedLang : 'en';

i18n.use(initReactI18next).init({
  resources,
  lng: initialLang,
  fallbackLng: 'en',
  defaultNS: 'common',
  ns: ['common', 'auth', 'dashboard', 'checklist', 'notifications'],
  interpolation: { escapeValue: false },
});

applyDocumentLanguage(initialLang);

export function switchLanguage(lang: Language): void {
  i18n.changeLanguage(lang);
  applyDocumentLanguage(lang);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('km_lang', lang);
  }
}

export default i18n;
