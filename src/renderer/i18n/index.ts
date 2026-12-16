import { create } from 'zustand';
import { ar } from './ar';
import { en } from './en';

export type Language = 'ar' | 'en';
export type TranslationKeys = keyof typeof ar;

interface I18nState {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKeys) => string;
  /** Pick between an Arabic and an English string for one-off text that is not in the dictionaries. */
  tr: (arText: string, enText: string) => string;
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
  tr: (arText: string, enText: string): string => (get().language === 'ar' ? arText : enText),
}));

export function useTranslation() {
  const { language, setLanguage, t, tr } = useI18nStore();
  return { language, setLanguage, t, tr, isRtl: language === 'ar' };
}

/** Same as `tr`, for code outside React components (stores, utilities, event handlers). */
export function trNow(arText: string, enText: string): string {
  return useI18nStore.getState().tr(arText, enText);
}

/** Whether the first letter of the text (ignoring digits, spaces and punctuation) is Arabic. */
function startsWithArabic(text: string): boolean {
  const firstLetter = text.match(/[A-Za-z؀-ۿ]/);
  return Boolean(firstLetter && /[؀-ۿ]/.test(firstLetter[0]));
}

/**
 * Many messages from the main process are written bilingually as "عربي / English".
 * Return only the half that matches the current language; leave other messages untouched.
 * The halves are told apart by the language each " / "-separated part starts with, so an
 * English half may still quote Arabic data such as a product name.
 */
export function localizeMessage(message: string): string {
  if (!message || !message.includes(' / ')) return message;
  // Validation errors arrive as one bilingual message per line.
  if (message.includes('\n')) return message.split('\n').map(localizeMessage).join('\n');
  const parts = message.split(' / ');
  const arabicStart = parts.map(startsWithArabic);
  const language = useI18nStore.getState().language;

  // "Arabic ... / English ..." : the Arabic parts come first, then only English parts.
  const firstEnglish = arabicStart.indexOf(false);
  if (firstEnglish > 0 && arabicStart.slice(firstEnglish).every((a) => !a)) {
    return language === 'ar' ? parts.slice(0, firstEnglish).join(' / ') : parts.slice(firstEnglish).join(' / ');
  }
  // "English ... / Arabic ..." : the reverse order.
  const firstArabic = arabicStart.indexOf(true);
  if (firstArabic > 0 && arabicStart.slice(firstArabic).every((a) => a)) {
    return language === 'ar' ? parts.slice(firstArabic).join(' / ') : parts.slice(0, firstArabic).join(' / ');
  }
  return message;
}
