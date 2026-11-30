"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { SaveWordButton } from "@/components/SaveWordButton";
import { api, errorText } from "@/lib/client/api";
import { useDictation } from "@/lib/client/speech";
import type { Level } from "@/lib/prefs";
import type { DescriptionFeedback } from "@/lib/types";

export type SceneCard = { id: string; image: string; title: string; alt: string };

type Props = { level: Level; scenes: SceneCard[]; task: string; minWords: number };

export function DescribePractice({ level, scenes, task, minWords }: Props) {
  const { t } = usePrefs();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<DescriptionFeedback | null>(null);
  const mic = useDictation((text) => setAnswer((prev) => (prev && !/\s$/.test(prev) ? `${prev} ${text}` : prev + text)));
  const scene = scenes[index];
  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  async function check(event: React.FormEvent) {
    event.preventDefault();
    if (!answer.trim()) {
      setError(t.describeEmpty);
      return;
    }
    mic.stop();
    setBusy(true);
    setError(null);
    try {
      setFeedback(await api<DescriptionFeedback>("/api/describe/check", { body: { sceneId: scene.id, level, answer } }));
    } catch (e) {
      setError(errorText(t, e));
    }
    setBusy(false);
  }

  function next() {
    mic.stop();
    setIndex((i) => (i + 1) % scenes.length);
    setAnswer("");
    setFeedback(null);
    setError(null);
  }

  return (
    <>
      <section className="card stack" aria-label={t.describe}>
        <div className="bar" style={{ justifyContent: "space-between" }}>
          <strong>{t.imageOf(index + 1, scenes.length)}</strong>
          <span className="small muted">{scene.title}</span>
        </div>
        {/* Plain <img>: the pictures are small local JPEGs, made to be shown as they are. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="describe-image" src={scene.image} alt={scene.alt} width={800} height={560} />
        <div className="describe-task">
          <div className="stat-label">{t.describeTask}</div>
          <p className="small">{task}</p>
          <p className="small muted">{t.describeAim(minWords)}</p>
        </div>

        <form className="stack" onSubmit={check}>
          <label className="sr-only" htmlFor="describe-answer">
            {t.yourAnswer}
          </label>
          <textarea
            id="describe-answer"
            className="diary-text short"
            lang="en"
            spellCheck
            value={answer}
            maxLength={3000}
            readOnly={!!feedback}
            placeholder={t.describePlaceholder}
            onChange={(e) => {
              setAnswer(e.target.value);
              setError(null);
            }}
          />
          <div className="bar" style={{ justifyContent: "space-between" }}>
            <span className="small muted">{t.words(wordCount)}</span>
            {mic.supported ? (
              <button
                type="button"
                className={mic.listening ? "pill-btn recording" : "pill-btn"}
                onClick={mic.listening ? mic.stop : mic.start}
                aria-pressed={mic.listening}
                disabled={!!feedback}
              >
                <Icon name={mic.listening ? "stop" : "mic"} size={16} strokeWidth={2} />
                {mic.listening ? t.diaryMicStop : t.diaryMicStart}
              </button>
            ) : (
              <span className="small muted">{t.diaryMicUnsupported}</span>
            )}
          </div>
          {mic.listening && (
            <p className="small" role="status" style={{ color: "var(--accent)" }}>
              {t.diaryMicListening}
            </p>
          )}
          {mic.error && <p className="notice error">{t.diaryMicError}</p>}
          {feedback ? (
            <div className="bar">
              <button type="button" className="btn" onClick={() => setFeedback(null)}>
                {t.describeTryAgain}
              </button>
              <button type="button" className="btn btn-primary" onClick={next}>
                {t.next}
              </button>
            </div>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Icon name="sparkle" size={18} />
              {busy ? t.describeChecking : t.describeCheck}
            </button>
          )}
        </form>
        {error && <p className="notice error">{error}</p>}
      </section>

      {feedback && <Feedback feedback={feedback} />}
    </>
  );
}

function Feedback({ feedback }: { feedback: DescriptionFeedback }) {
  const { t } = usePrefs();
  const criteria = [
    [t.describeLanguage, feedback.scores.language],
    [t.describeCohesion, feedback.scores.cohesion],
    [t.describeCoherence, feedback.scores.coherence],
  ] as const;
  return (
    <section className="card stack result" aria-label={t.describeResult} role="status">
      <h2 className="section-title" style={{ margin: 0 }}>
        {t.describeResult}
      </h2>
      <div className="score">{t.scoreLabel(feedback.score)}</div>
      <ul className="criteria">
        {criteria.map(([label, value]) => (
          <li key={label}>
            <div className="bar" style={{ justifyContent: "space-between" }}>
              <span className="small">{label}</span>
              <strong className="small">{value}</strong>
            </div>
            <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
              <span style={{ width: `${value}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {feedback.feedback && <p>{feedback.feedback}</p>}
      <div>
        <div className="stat-label">{t.diaryCorrected}</div>
        <p lang="en" className="corrected">
          {feedback.corrected}
        </p>
      </div>
      <div>
        <div className="stat-label">{t.diaryCorrections}</div>
        {feedback.corrections.length === 0 ? (
          <p className="small" style={{ color: "var(--ok)" }}>
            {t.diaryNoCorrections}
          </p>
        ) : (
          <ul className="corrections">
            {feedback.corrections.map((c, i) => (
              <li key={i}>
                <div lang="en">
                  <del>{c.original}</del> → <ins>{c.fixed}</ins>
                </div>
                {c.explanation && <div className="small muted">{c.explanation}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {feedback.missed.length > 0 && (
        <div>
          <div className="stat-label">{t.describeMissed}</div>
          <ul className="small" lang="en">
            {feedback.missed.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      {feedback.newWords.length > 0 && (
        <div>
          <div className="stat-label">{t.diaryNewWords}</div>
          <ul className="word-list">
            {feedback.newWords.map((w) => (
              <li key={w.term}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong lang="en">{w.term}</strong>
                  {w.translation && <span className="muted"> · {w.translation}</span>}
                </div>
                <SaveWordButton word={w} source="manual" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
