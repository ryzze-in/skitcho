import { useCallback } from "react";
import { useAppStore } from "../store/useAppStore";
import type { Language } from "../lib/preferences";
import { autoTranslate, translate } from "./translations";

export interface I18n {
  language: Language;
  locale: string;
  t: (key: string, params?: Record<string, string | number>) => string;
  localizeName: (name?: string) => string | undefined;
  setLanguage: (language: Language) => void;
}

export function useI18n(): I18n {
  const language = useAppStore((state) => state.language);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language],
  );
  return {
    language,
    locale: language === "de" ? "de-DE" : "en-US",
    t,
    localizeName: (name?: string) => {
      if (!name) return name;
      return language === "de" ? name : autoTranslate(name);
    },
    setLanguage,
  };
}
