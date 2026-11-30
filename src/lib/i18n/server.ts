import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, parseLocale, parseTheme, THEME_COOKIE } from "../prefs";
import { getDictionary } from "./dictionaries";

/** Language and theme chosen on this device, read from cookies. */
export async function getDevicePrefs() {
  const store = await cookies();
  const locale = parseLocale(store.get(LANG_COOKIE)?.value);
  const theme = parseTheme(store.get(THEME_COOKIE)?.value);
  return { locale, theme, t: getDictionary(locale) };
}
