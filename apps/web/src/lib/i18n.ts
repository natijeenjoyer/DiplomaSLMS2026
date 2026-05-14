import i18n, { type InitOptions } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import enAuth from '../locales/en/auth.json';
import enCatalog from '../locales/en/catalog.json';
import enCommon from '../locales/en/common.json';
import enHome from '../locales/en/home.json';
import enReader from '../locales/en/reader.json';
import enAdmin from '../locales/en/admin.json';
import enLibrarian from '../locales/en/librarian.json';
import enChat from '../locales/en/chat.json';
import kkAuth from '../locales/kk/auth.json';
import kkCatalog from '../locales/kk/catalog.json';
import kkCommon from '../locales/kk/common.json';
import kkHome from '../locales/kk/home.json';
import kkReader from '../locales/kk/reader.json';
import kkAdmin from '../locales/kk/admin.json';
import kkLibrarian from '../locales/kk/librarian.json';
import kkChat from '../locales/kk/chat.json';
import ruAuth from '../locales/ru/auth.json';
import ruCatalog from '../locales/ru/catalog.json';
import ruCommon from '../locales/ru/common.json';
import ruHome from '../locales/ru/home.json';
import ruReader from '../locales/ru/reader.json';
import ruAdmin from '../locales/ru/admin.json';
import ruLibrarian from '../locales/ru/librarian.json';
import ruChat from '../locales/ru/chat.json';

// Custom detector: reads from the Zustand persist format for slms-lang
const zustandDetector = {
  name: 'zustandStore',
  lookup(): string | undefined {
    try {
      const raw = localStorage.getItem('slms-lang');
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as { state?: { lang?: string } };
      const lang = parsed.state?.lang;
      if (lang === 'en' || lang === 'ru' || lang === 'kk') return lang;
    } catch {
      // ignore parse errors
    }
    return undefined;
  },
  cacheUserLanguage(): void {},
};

const detector = new LanguageDetector();
detector.addDetector(zustandDetector);

const options: InitOptions = {
  resources: {
    en: { common: enCommon, home: enHome, auth: enAuth, catalog: enCatalog, reader: enReader, admin: enAdmin, librarian: enLibrarian, chat: enChat },
    ru: { common: ruCommon, home: ruHome, auth: ruAuth, catalog: ruCatalog, reader: ruReader, admin: ruAdmin, librarian: ruLibrarian, chat: ruChat },
    kk: { common: kkCommon, home: kkHome, auth: kkAuth, catalog: kkCatalog, reader: kkReader, admin: kkAdmin, librarian: kkLibrarian, chat: kkChat },
  },
  fallbackLng: 'en',
  supportedLngs: ['en', 'ru', 'kk'],
  detection: {
    order: ['zustandStore', 'navigator'],
    caches: [],
  },
  defaultNS: 'common',
  interpolation: { escapeValue: false },
};

void i18n.use(detector).use(initReactI18next).init(options);

export default i18n;
