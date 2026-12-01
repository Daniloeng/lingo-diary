"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { LangToggle, ThemeToggle } from "./PrefToggles";
import { usePrefs } from "./PrefsProvider";
import { MODULES } from "./modules";

/** Where the back arrow goes on pages that are not in the bottom navigation. */
function backHref(pathname: string) {
  if (["/perfil", "/vocabulario", "/flashcards", "/progresso", "/nivelamento", "/imagens"].some((p) => pathname.startsWith(p))) return "/";
  if (/^\/leituras\/.+/.test(pathname)) return "/leituras";
  if (/^\/conversa\/.+/.test(pathname)) return "/conversa";
  return null;
}

export function AppHeader({ name }: { name: string }) {
  const pathname = usePathname();
  const { t, locale } = usePrefs();

  const isHome = pathname === "/";
  const back = backHref(pathname);
  const mod = MODULES.find((m) => pathname.startsWith(m.href));
  const title = isHome
    ? t.hello(name)
    : pathname.startsWith("/perfil")
      ? t.profile
      : pathname.startsWith("/vocabulario")
        ? t.vocab
        : pathname.startsWith("/flashcards")
          ? t.flashcards
          : pathname.startsWith("/progresso")
            ? t.progress
            : pathname.startsWith("/nivelamento")
              ? t.placement
              : pathname.startsWith("/imagens")
                ? t.describeTitle
                : mod
          ? t[mod.key]
          : t.appName;
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  const dateLine = new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <header className="app-header">
      {back && (
        <Link href={back} className="icon-btn ghost back" aria-label={t.back}>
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
