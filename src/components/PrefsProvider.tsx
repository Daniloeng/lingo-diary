"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { getDictionary, type Dictionary, type Locale } from "@/lib/i18n/dictionaries";
import { LANG_COOKIE, THEME_COOKIE, type Profile, type Theme } from "@/lib/prefs";
import { warmUpVoices } from "@/lib/client/speech";
import { createClient } from "@/lib/supabase/client";

type PrefsContextValue = {
  locale: Locale;
  /** null = following the device setting */
  theme: Theme | null;
  /** The theme actually on screen. */
  resolvedTheme: Theme;
  t: Dictionary;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: Theme) => void;
  /** Saves fields of the signed-in user's profile. */
  saveProfile: (fields: Partial<Omit<Profile, "id">>) => Promise<boolean>;
  /** Called once the signed-in user's profile is known. */
  attachProfile: (profile: Profile) => void;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

const ONE_YEAR = 60 * 60 * 24 * 365;

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

function applyTheme(theme: Theme | null) {
  const root = document.documentElement;
  if (theme) root.dataset.theme = theme;
  else delete root.dataset.theme;
  const meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (meta && theme) meta.setAttribute("content", theme === "dark" ? "#0F1115" : "#F6F6F3");
}

function subscribeSystemTheme(onChange: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useSystemTheme(): Theme {
  return useSyncExternalStore(
    subscribeSystemTheme,
    () => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
    () => "light",
  );
}

export function PrefsProvider({
  initialLocale,
  initialTheme,
  children,
}: {
  initialLocale: Locale;
  initialTheme: Theme | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [theme, setThemeState] = useState<Theme | null>(initialTheme);
  const userId = useRef<string | null>(null);
  const systemTheme = useSystemTheme();

  const saveProfile = useCallback(async (fields: Partial<Omit<Profile, "id">>) => {
    if (!userId.current) return false;
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update(fields).eq("id", userId.current);
    return !error;
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      writeCookie(LANG_COOKIE, next);
      document.documentElement.lang = next === "pt" ? "pt-BR" : "en";
      void saveProfile({ ui_lang: next });
      // Server-rendered text reads the cookie, so render it again.
      router.refresh();
    },
    [router, saveProfile],
  );

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next);
      writeCookie(THEME_COOKIE, next);
      applyTheme(next);
      void saveProfile({ theme: next });
    },
    [saveProfile],
  );

  const attachProfile = useCallback(
    (profile: Profile) => {
      userId.current = profile.id;
      // The account wins over this device, so the choice follows the user
      // between phone and computer. A new account takes this device's choice.
      const missing: Partial<Omit<Profile, "id">> = {};
      if (profile.ui_lang) {
        if (profile.ui_lang !== locale) {
          setLocaleState(profile.ui_lang);
          writeCookie(LANG_COOKIE, profile.ui_lang);
          document.documentElement.lang = profile.ui_lang === "pt" ? "pt-BR" : "en";
          router.refresh();
        }
      } else {
        missing.ui_lang = locale;
      }
      if (profile.theme) {
        if (profile.theme !== theme) {
          setThemeState(profile.theme);
          writeCookie(THEME_COOKIE, profile.theme);
          applyTheme(profile.theme);
        }
      } else if (theme) {
        missing.theme = theme;
      }
      if (Object.keys(missing).length) void saveProfile(missing);
    },
    [locale, theme, router, saveProfile],
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Chrome loads speech voices lazily; asking early means the chosen voice is ready on the first "Listen".
  useEffect(() => {
    warmUpVoices();
  }, []);

  const value = useMemo<PrefsContextValue>(
    () => ({
      locale,
      theme,
      resolvedTheme: theme ?? systemTheme,
      t: getDictionary(locale),
      setLocale,
      setTheme,
      saveProfile,
      attachProfile,
    }),
    [locale, theme, systemTheme, setLocale, setTheme, saveProfile, attachProfile],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}

/** Hooks the signed-in user's profile into the preferences, once. */
export function ProfileSync({ profile }: { profile: Profile }) {
  const { attachProfile } = usePrefs();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    attachProfile(profile);
  }, [attachProfile, profile]);
  return null;
}
