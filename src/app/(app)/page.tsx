import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CURRENT_PHASE, MODULES } from "@/components/modules";
import { getDevicePrefs } from "@/lib/i18n/server";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const [{ t }, { profile }] = await Promise.all([getDevicePrefs(), getSession()]);
  const supabase = await createClient();
  const { count } = await supabase.from("vocabulary").select("id", { count: "exact", head: true });

  return (
    <>
      <div className="grid-2">
        <Link href="/perfil" className="card stat stat-accent">
          <div className="stat-label">{t.yourLevel}</div>
          <div className="stat-value">{profile.level ?? "—"}</div>
          <div className="small" style={{ opacity: 0.9 }}>
            {profile.level ? t.changeLevel : t.noLevel}
          </div>
        </Link>
        <div className="card stat">
          <div className="stat-label" style={{ color: "var(--warn)" }}>
            <Icon name="flame" size={16} strokeWidth={2} />
            {t.streakLabel}
          </div>
          <div className="stat-value">—</div>
          <div className="small muted">{t.soonShort}</div>
        </div>
      </div>

      {!profile.level && (
        <Link href="/perfil" className="card cta-card">
          <div className="cta-icon">
            <Icon name="target" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>{t.pickLevelTitle}</div>
            <div className="small muted">{t.pickLevelSub}</div>
          </div>
          <span className="cta-go">{t.pickLevelCta}</span>
        </Link>
      )}

      <h2 className="section-title">{t.practice}</h2>
      <div className="grid-2">
        {MODULES.map((m) => (
          <Link key={m.href} href={m.href} className="card module-card">
            <div className="module-head">
              <div className="module-icon">
                <Icon name={m.icon} />
              </div>
              <span className={m.phase === CURRENT_PHASE ? "badge badge-new" : "badge"}>
                {m.phase === CURRENT_PHASE ? t.newBadge : t.soonShort}
              </span>
            </div>
            <div className="module-title">{t[m.key]}</div>
            <div className="module-sub">{t[m.sub]}</div>
          </Link>
        ))}
      </div>

      <Link href="/vocabulario" className="card cta-card">
        <div className="cta-icon">
          <Icon name="words" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{t.vocab}</div>
          <div className="small muted">
            {t.vocabSub} · {t.words(count ?? 0)}
          </div>
        </div>
        <Icon name="chevron" size={18} />
      </Link>
    </>
  );
}
