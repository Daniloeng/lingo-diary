"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { api } from "@/lib/client/api";
import { GOAL_OPTIONS } from "@/lib/progress";

export function GoalPicker({ goal }: { goal: number }) {
  const router = useRouter();
  const { t } = usePrefs();
  const [value, setValue] = useState(goal);
  const [error, setError] = useState(false);

  async function pick(next: number) {
    const previous = value;
    setValue(next);
    setError(false);
    try {
      await api("/api/progress/goal", { method: "PUT", body: { goal: next } });
      router.refresh();
    } catch {
      setValue(previous);
      setError(true);
    }
  }

  return (
    <section className="card stack" aria-labelledby="goal-label">
      <h2 className="section-title" id="goal-label" style={{ margin: 0 }}>
        {t.dailyGoal}
      </h2>
      <p className="small muted">{t.goalHelp}</p>
      <div className="segmented tabs" role="group" aria-labelledby="goal-label">
        {GOAL_OPTIONS.map((n) => (
          <button key={n} type="button" aria-pressed={value === n} onClick={() => pick(n)}>
            {t.goalOption(n)}
          </button>
        ))}
      </div>
      {error && <p className="notice error">{t.saveError}</p>}
    </section>
  );
}
