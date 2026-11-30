"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { PLACEMENT_QUESTIONS, placementLevel } from "@/content/placement";
import { api } from "@/lib/client/api";
import type { Level } from "@/lib/prefs";

export function PlacementTest({ current }: { current: Level | null }) {
  const router = useRouter();
  const { t, saveProfile } = usePrefs();
  const [step, setStep] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const total = PLACEMENT_QUESTIONS.length;

  function answer(choice: number | null) {
    const next = [...answers, choice];
    setAnswers(next);
    setStep(next.length);
    if (next.length === total) void api("/api/progress/log", { body: { kind: "placement", ref: "test" } }).catch(() => {});
  }

  async function applyLevel(level: Level) {
    setSaved("saving");
    const ok = await saveProfile({ level });
    setSaved(ok ? "saved" : "error");
    if (ok) router.refresh();
  }

  if (step === null) {
    return (
      <section className="card stack">
        <h2 style={{ margin: 0 }}>{t.placement}</h2>
        <p className="muted">{t.placementSub}</p>
        {current && (
          <p className="small">
            {t.yourLevel}: <strong>{current}</strong>
          </p>
        )}
        <button type="button" className="btn btn-primary" onClick={() => setStep(0)}>
          {t.placementStart}
        </button>
      </section>
    );
  }

  if (step >= total) {
    const level = placementLevel(answers);
    const right = PLACEMENT_QUESTIONS.filter((q, i) => answers[i] === q.answer).length;
    return (
      <section className="card stack" role="status" aria-label={t.placementResult}>
        <div className="stat-label">{t.placementResult}</div>
        <div className="stat-value placement-level">{level}</div>
        <p className="muted">{t.placementScore(right, total)}</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => applyLevel(level)}
          disabled={saved === "saving" || saved === "saved"}
        >
          {saved === "saved" ? t.placementUsed : t.placementUse}
        </button>
        {saved === "error" && <p className="notice error">{t.saveError}</p>}
        <button
          type="button"
          className="btn"
          onClick={() => {
            setAnswers([]);
            setSaved("idle");
            setStep(0);
          }}
        >
          {t.placementAgain}
        </button>
      </section>
    );
  }

  const q = PLACEMENT_QUESTIONS[step];
  return (
    <section className="card stack" aria-label={t.placementQuestion(step + 1, total)}>
      <div className="small muted">{t.placementQuestion(step + 1, total)}</div>
      <div className="progress-track" aria-hidden="true">
        <span style={{ width: `${(step / total) * 100}%` }} />
      </div>
      <p lang="en" className="placement-q">
        {q.question}
      </p>
      <div className="stack">
        {q.options.map((option, i) => (
          <button key={option} type="button" className="btn option-btn" lang="en" onClick={() => answer(i)}>
            {option}
          </button>
        ))}
        <button type="button" className="link-btn" onClick={() => answer(null)}>
          {t.placementSkip}
        </button>
      </div>
    </section>
  );
}
