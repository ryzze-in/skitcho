export type Theme = "light" | "dark";
export type Language = "en" | "de";

const THEME_KEY = "skitcho:theme";
const LANGUAGE_KEY = "skitcho:language";

export const DEFAULT_THEME: Theme = "dark";
export const DEFAULT_LANGUAGE: Language = "en";

function readStorage(key: string): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function loadTheme(): Theme {
  const value = readStorage(THEME_KEY);
  return value === "light" || value === "dark" ? value : DEFAULT_THEME;
}

export function loadLanguage(): Language {
  const value = readStorage(LANGUAGE_KEY);
  return value === "de" || value === "en" ? value : DEFAULT_LANGUAGE;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // ignore
  }
}

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export function applyLanguage(language: Language): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
}
