"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { LangToggle, ThemeToggle } from "./PrefToggles";
import { usePrefs } from "./PrefsProvider";
import { MODULES } from "./modules";

export function AppHeader({ name }: { name: string }) {
  const pathname = usePathname();
  const { t, locale } = usePrefs();

  const isHome = pathname === "/";
  const isProfile = pathname.startsWith("/perfil");
  const mod = MODULES.find((m) => pathname.startsWith(m.href));
  const title = isHome ? t.hello(name) : isProfile ? t.profile : mod ? t[mod.key] : t.appName;
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  const dateLine = new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <header className="app-header">
      {isProfile && (
        <Link href="/" className="icon-btn ghost back" aria-label={t.back}>
          <Icon name="back" />
        </Link>
      )}
      <div className="app-header-title">
        {isHome && (
          <div className="muted small" suppressHydrationWarning>
            {dateLine.charAt(0).toUpperCase() + dateLine.slice(1)}
          </div>
        )}
        <h1>{title}</h1>
      </div>
      <LangToggle />
      <ThemeToggle />
      <Link href="/perfil" className="avatar-btn" aria-label={t.profile}>
        {initial}
      </Link>
    </header>
  );
}
