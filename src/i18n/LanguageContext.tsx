import React, { createContext, useContext, useEffect, useState } from 'react';
import { Globe } from 'lucide-react';

export type AppLanguage = 'am' | 'en';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
}

const STORAGE_KEY = 'sw_khc_mission_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'am',
  setLang: () => {},
  toggleLang: () => {},
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'am') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'am';
  });

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const toggleLang = () => {
    setLang(lang === 'am' ? 'en' : 'am');
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'en'
        ? 'Southwest Zone Kale Heywet Mission Department'
        : 'ደቡብ ምዕራብ ቀጠና ቃለ ሕይወት ሚሽን ክፍል';
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export const LanguageSwitcher: React.FC<{
  dark?: boolean;
  compact?: boolean;
}> = ({ dark = false, compact = false }) => {
  const { lang, setLang } = useLanguage();

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => setLang(lang === 'am' ? 'en' : 'am')}
        className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          dark
            ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
        aria-label={lang === 'am' ? 'Switch to English' : 'ወደ አማርኛ ቀይር'}
        title={lang === 'am' ? 'Switch to English' : 'ወደ አማርኛ ቀይር'}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" />
        <span>{lang === 'am' ? 'EN' : 'አማ'}</span>
      </button>
    );
  }

  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-lg border ${
        dark
          ? 'border-white/15 bg-white/10'
          : 'border-slate-200 bg-slate-100'
      }`}
      role="group"
      aria-label="Language"
    >
      <button
        type="button"
        onClick={() => setLang('am')}
        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
          lang === 'am'
            ? dark
              ? 'bg-white text-[#0f2922]'
              : 'bg-white text-slate-900 shadow-xs'
            : dark
              ? 'text-slate-200 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        አማርኛ
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
          lang === 'en'
            ? dark
              ? 'bg-white text-[#0f2922]'
              : 'bg-white text-slate-900 shadow-xs'
            : dark
              ? 'text-slate-200 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        English
      </button>
    </div>
  );
};
