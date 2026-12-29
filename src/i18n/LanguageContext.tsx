import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Language } from '../types';
import { TRANSLATIONS } from './translations';

type FontScale = 'sm' | 'md' | 'lg';

interface LanguageContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  t: (typeof TRANSLATIONS)['en'] | (typeof TRANSLATIONS)['kn'];
  fontScale: FontScale;
  setFontScale: (s: FontScale) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('vs_lang');
    return saved === 'kn' ? 'kn' : 'en';
  });
  const [fontScale, setFontScaleState] = useState<FontScale>(() => {
    const saved = localStorage.getItem('vs_font_scale');
    return saved === 'sm' || saved === 'lg' ? saved : 'md';
  });
  const [highContrast, setHighContrastState] = useState<boolean>(() => {
    return localStorage.getItem('vs_high_contrast') === 'true';
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'kn' ? 'kn' : 'en';
    localStorage.setItem('vs_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.remove('font-scale-sm', 'font-scale-lg');
    if (fontScale === 'sm') document.documentElement.classList.add('font-scale-sm');
    if (fontScale === 'lg') document.documentElement.classList.add('font-scale-lg');
    localStorage.setItem('vs_font_scale', fontScale);
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    localStorage.setItem('vs_high_contrast', String(highContrast));
  }, [highContrast]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang: setLangState,
        toggleLang: () => setLangState((prev) => (prev === 'en' ? 'kn' : 'en')),
        t: TRANSLATIONS[lang],
        fontScale,
        setFontScale: setFontScaleState,
        highContrast,
        setHighContrast: setHighContrastState,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
