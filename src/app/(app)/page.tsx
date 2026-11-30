import Link from "next/link";
import { Icon } from "@/components/Icon";
import { MODULES } from "@/components/modules";
import { getDevicePrefs } from "@/lib/i18n/server";
import { getSession } from "@/lib/profile";
import { loadProgress } from "@/lib/progress-server";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const [{ t }, { profile, user }] = await Promise.all([getDevicePrefs(), getSession()]);
  const supabase = await createClient();
  const [{ count }, { count: due }, progress] = await Promise.all([
    supabase.from("vocabulary").select("id", { count: "exact", head: true }),
    supabase.from("vocabulary").select("id", { count: "exact", head: true }).lte("due_at", new Date().toISOString()),
    loadProgress(supabase, user.id),
  ]);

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
        <Link href="/progresso" className="card stat">
          <div className="stat-label" style={{ color: "var(--warn)" }}>
            <Icon name="flame" size={16} strokeWidth={2} />
            {t.streakLabel}
          </div>
          <div className="stat-value">{t.dayStreak(progress.streak)}</div>
          <div className="small muted">
            {progress.today >= progress.goal ? t.goalReached : t.todayProgress(progress.today, progress.goal)}
          </div>
        </Link>
      </div>

      {!profile.level && (
        <Link href="/nivelamento" className="card cta-card">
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
            </div>
            <div className="module-title">{t[m.key]}</div>
            <div className="module-sub">{t[m.sub]}</div>
          </Link>
        ))}
      </div>

      <Link href="/imagens" className="card cta-card">
        <div className="cta-icon">
          <Icon name="image" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{t.describe}</div>
          <div className="small muted">{t.describeSub}</div>
        </div>
        <span className="cta-go">{t.describeCta}</span>
      </Link>

      {(due ?? 0) > 0 && (
        <Link href="/flashcards" className="card cta-card">
          <div className="cta-icon">
            <Icon name="sync" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>{t.flashcards}</div>
            <div className="small muted">{t.dueCount(due ?? 0)}</div>
          </div>
          <span className="cta-go">{t.reviewNow}</span>
        </Link>
      )}

      <div className="grid-2">
        <Link href="/flashcards" className="card module-card">
          <div className="module-head">
            <div className="module-icon">
              <Icon name="sync" />
            </div>
            <span className="badge badge-new">{t.newBadge}</span>
          </div>
          <div className="module-title">{t.flashcards}</div>
          <div className="module-sub">{t.flashcardsSub}</div>
        </Link>
        <Link href="/progresso" className="card module-card">
          <div className="module-head">
            <div className="module-icon">
              <Icon name="target" />
            </div>
            <span className="badge badge-new">{t.newBadge}</span>
          </div>
          <div className="module-title">{t.progress}</div>
          <div className="module-sub">{t.progressSub}</div>
        </Link>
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
