import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { FieldLang } from '../components/VoiceAperture';
import { en, type AppMessages } from './en';
import { te } from './te';
import { hi } from './hi';

export type AppLang = FieldLang;

export const LANG_STORAGE_KEY = 'vt_field_lang';

export const TRANSLATIONS: Record<FieldLang, AppMessages> = {
  en,
  te,
  hi,
};

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: FieldLang;
  nativeLabel: string;
  shortLabel: string;
}> = [
  { code: 'en', nativeLabel: 'English', shortLabel: 'EN' },
  { code: 'te', nativeLabel: 'తెలుగు', shortLabel: 'తెలుగు' },
  { code: 'hi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी' },
];

export interface LanguageContextValue {
  lang: FieldLang;
  setLang: (next: FieldLang) => void;
  t: AppMessages;
}

const DEFAULT_CONTEXT: LanguageContextValue = {
  lang: 'en',
  setLang: () => undefined,
  t: en,
};

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_CONTEXT);

function readStoredLang(): FieldLang {
  try {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'te' || saved === 'hi' ? saved : 'en';
  } catch {
    return 'en';
  }
}

export interface LanguageProviderProps {
  children?: React.ReactNode;
  lang?: FieldLang;
  onChangeLang?: (next: FieldLang) => void;
}

export const LanguageProvider: React.FC<LanguageProviderProps> = ({
  children,
  lang: controlledLang,
  onChangeLang,
}) => {
  const [internalLang, setInternalLang] = useState<FieldLang>(readStoredLang);
  const lang = controlledLang ?? internalLang;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
  }, [lang]);

  const setLang = useCallback(
    (next: FieldLang) => {
      if (onChangeLang) {
        onChangeLang(next);
        return;
      }
      setInternalLang(next);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore storage errors on restricted browsers
      }
    },
    [onChangeLang]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang],
    }),
    [lang, setLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export type { AppMessages };
export { en, te, hi };
