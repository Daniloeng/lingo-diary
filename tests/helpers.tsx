import { render } from "@testing-library/react";
import { vi } from "vitest";
import { PrefsProvider } from "@/components/PrefsProvider";
import type { Locale } from "@/lib/i18n/dictionaries";
import type { Theme } from "@/lib/prefs";

export { nav, router } from "./mocks/next-navigation";

export function renderWithPrefs(
  ui: React.ReactElement,
  { locale = "pt", theme = null }: { locale?: Locale; theme?: Theme | null } = {},
) {
  return render(
    <PrefsProvider initialLocale={locale} initialTheme={theme}>
      {ui}
    </PrefsProvider>,
  );
}

/** Fake cookie store for next/headers in server component tests. */
export function cookieStore(values: Record<string, string> = {}) {
  const map = new Map(Object.entries(values));
  return {
    get: (name: string) => (map.has(name) ? { name, value: map.get(name)! } : undefined),
    getAll: () => [...map.entries()].map(([name, value]) => ({ name, value })),
    set: vi.fn((name: string, value: string) => map.set(name, value)),
  };
}
