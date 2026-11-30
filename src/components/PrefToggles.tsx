"use client";

import { usePrefs } from "./PrefsProvider";
import { Icon } from "./Icon";

export function LangToggle() {
  const { locale, setLocale, t } = usePrefs();
  return (
    <button
      type="button"
      className="pill-btn"
      aria-label={t.langAria}
      onClick={() => setLocale(locale === "pt" ? "en" : "pt")}
    >
      {t.langSwitch}
    </button>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme, t } = usePrefs();
  const dark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={dark ? t.themeAriaToLight : t.themeAriaToDark}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Icon name={dark ? "sun" : "moon"} size={18} />
    </button>
  );
}
