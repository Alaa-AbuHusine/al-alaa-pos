import { create } from 'zustand';
import { ar } from './ar';
import { en } from './en';

export type Language = 'ar' | 'en';
export type TranslationKeys = keyof typeof ar;

interface I18nState {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKeys) => string;
}

const getStoredLanguage = (): Language => {
  try {
    const saved = localStorage.getItem('pos_language');
    if (saved === 'ar' || saved === 'en') {
      return saved;
    }
  } catch (e) {
    // Ignore error
  }
  return 'ar';
};

const initialLang = getStoredLanguage();
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLang;
  document.documentElement.dir = initialLang === 'ar' ? 'rtl' : 'ltr';
}

export const useI18nStore = create<I18nState>((set, get) => ({
  language: initialLang,
  setLanguage: (lang: Language) => {
    try {
      localStorage.setItem('pos_language', lang);
    } catch (e) {
      // Ignore error
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
    set({ language: lang });
  },
  t: (key: TranslationKeys): string => {
    const lang = get().language;
    const dictionary = lang === 'ar' ? ar : en;
    return dictionary[key] || ar[key] || key;
  },
}));

export function useTranslation() {
  const { language, setLanguage, t } = useI18nStore();
  return { language, setLanguage, t, isRtl: language === 'ar' };
}
