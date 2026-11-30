import { DEFAULT_LOCALE, isLocale, type Locale } from "./i18n/dictionaries";

export const LANG_COOKIE = "ld-lang";
export const THEME_COOKIE = "ld-theme";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

export function parseLocale(value: string | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** null means "follow the device setting". */
export function parseTheme(value: string | undefined): Theme | null {
  return isTheme(value) ? value : null;
}

/** Row of the public.profiles table. */
export type Profile = {
  id: string;
  display_name: string | null;
  ui_lang: Locale | null;
  theme: Theme | null;
  level: Level | null;
};
