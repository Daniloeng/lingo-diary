import { formatDay } from "@/lib/dates";
import { getDevicePrefs } from "@/lib/i18n/server";
import { getSession } from "@/lib/profile";
import { loadProgress } from "@/lib/progress-server";
import { createClient } from "@/lib/supabase/server";
import { GoalPicker } from "./GoalPicker";

export default async function ProgressPage() {
  const [{ t, locale }, { user }] = await Promise.all([getDevicePrefs(), getSession()]);
  const supabase = await createClient();
  const count = (table: string) => supabase.from(table).select("id", { count: "exact", head: true });
  const [progress, words, diary, listening, conversations] = await Promise.all([
    loadProgress(supabase, user.id),
    count("vocabulary"),
    count("diary_entries"),
    supabase.from("listening_attempts").select("score").limit(1000),
    count("conversations"),
  ]);
  const scores = (listening.data ?? []).map((r) => r.score).filter((s): s is number => typeof s === "number");
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const max = Math.max(progress.goal, ...progress.week.map((d) => d.count));

  const totals: [string, string | number][] = [
    [t.activeDays, progress.activeDays],
    [t.totalWords, words.count ?? 0],
    [t.totalDiary, diary.count ?? 0],
    [t.totalListening, listening.data?.length ?? 0],
    [t.avgListening, average === null ? "—" : `${average}%`],
    [t.totalConversations, conversations.count ?? 0],
  ];

  return (
    <>
      <div className="grid-2">
        <div className="card stat stat-accent">
          <div className="stat-label">{t.streakLabel}</div>
          <div className="stat-value">{t.dayStreak(progress.streak)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">{t.todayGoal}</div>
          <div className="stat-value">
            {progress.today}/{progress.goal}
          </div>
          <div className="small muted">{progress.today >= progress.goal ? t.goalReached : t.todayProgress(progress.today, progress.goal)}</div>
        </div>
      </div>

      <section className="card stack" aria-label={t.last7Days}>
        <h2 className="section-title" style={{ margin: 0 }}>
          {t.last7Days}
        </h2>
        <ol className="week-chart">
          {progress.week.map((d) => (
            <li key={d.day} title={`${formatDay(d.day, locale)}: ${d.count}`}>
              <span className="week-count">{d.count}</span>
              <span
                className={d.count >= progress.goal ? "week-bar met" : "week-bar"}
                style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
              />
              <span className="week-day">{formatDay(d.day, locale).split(/[ ,.]/)[0]}</span>
            </li>
          ))}
        </ol>
      </section>

      <GoalPicker goal={progress.goal} />

      <section className="card stack" aria-label={t.totals}>
        <h2 className="section-title" style={{ margin: 0 }}>
          {t.totals}
        </h2>
        <dl className="totals">
          {totals.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
