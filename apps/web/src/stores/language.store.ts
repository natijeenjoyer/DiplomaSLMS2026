import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Language = 'en' | 'kz' | 'ru';

interface LanguageState {
  lang: Language;
  setLang: (lang: Language) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({ lang: 'en' as Language, setLang: (lang) => set({ lang }) }),
    { name: 'slms-lang' },
  ),
);
