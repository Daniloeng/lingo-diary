"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { MODULES } from "./modules";
import { usePrefs } from "./PrefsProvider";

export function BottomNav() {
  const pathname = usePathname();
  const { t } = usePrefs();
  const items = [{ key: "home" as const, href: "/", icon: "home" as const }, ...MODULES];

  return (
    <nav className="bottom-nav" aria-label={t.navAria}>
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? "nav-item active" : "nav-item"}
            aria-current={active ? "page" : undefined}
          >
            <Icon name={item.icon} />
            <span>{t[item.key]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
