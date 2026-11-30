"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { SaveWordButton } from "@/components/SaveWordButton";
import { promptFor } from "@/content/prompts";
import { api, errorText } from "@/lib/client/api";
import { useDictation } from "@/lib/client/speech";
import type { DiaryEntry, DiaryFeedback } from "@/lib/types";

type Status = { kind: "idle" | "saving" | "saved" | "correcting" } | { kind: "error"; message: string };

export function DiaryEditor({ date, entry }: { date: string; entry: DiaryEntry | null }) {
  const router = useRouter();
  const { t } = usePrefs();
  const [content, setContent] = useState(entry?.content ?? "");
  const [feedback, setFeedback] = useState<DiaryFeedback | null>(entry?.feedback ?? null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const mic = useDictation((text) => {
    setContent((prev) => (prev && !/\s$/.test(prev) ? `${prev} ${text}` : prev + text));
    setStatus({ kind: "idle" });
  });

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const busy = status.kind === "saving" || status.kind === "correcting";

  async function save() {
    setStatus({ kind: "saving" });
    try {
      await api("/api/diary", { method: "PUT", body: { date, content } });
      if (feedback && content !== entry?.content) setFeedback(null);
      setStatus({ kind: "saved" });
      router.refresh();
    } catch (error) {
      setStatus({ kind: "error", message: errorText(t, error) });
    }
  }

  async function correct() {
    if (!content.trim()) {
      setStatus({ kind: "error", message: t.diaryEmpty });
      return;
    }
    mic.stop();
    setStatus({ kind: "correcting" });
    try {
      setFeedback(await api<DiaryFeedback>("/api/diary/correct", { body: { date, content } }));
      setStatus({ kind: "idle" });
      router.refresh();
    } catch (error) {
      setStatus({ kind: "error", message: errorText(t, error) });
    }
  }

  return (
    <>
      <div className="card prompt-card">
        <div className="stat-label">{t.diaryPromptLabel}</div>
        <p lang="en">{promptFor(date)}</p>
      </div>

      <div className="card stack">
        <label className="sr-only" htmlFor="diary-text">
          {t.diary}
        </label>
        <textarea
          id="diary-text"
          className="diary-text"
          lang="en"
          spellCheck
          value={content}
          maxLength={10000}
          placeholder={t.diaryPlaceholder}
          onChange={(e) => {
            setContent(e.target.value);
            if (status.kind === "saved") setStatus({ kind: "idle" });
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

        <div className="bar">
          <button type="button" className="btn" onClick={save} disabled={busy}>
            {status.kind === "saving" ? t.working : t.diarySave}
          </button>
          <button type="button" className="btn btn-primary" onClick={correct} disabled={busy}>
            <Icon name="sparkle" size={18} />
            {status.kind === "correcting" ? t.diaryCorrecting : t.diaryCorrect}
          </button>
        </div>
        {status.kind === "saved" && (
          <p className="small" role="status" style={{ color: "var(--ok)" }}>
            {t.diarySaved}
          </p>
        )}
        {status.kind === "error" && <p className="notice error">{status.message}</p>}
      </div>

      {feedback && <Feedback feedback={feedback} />}
    </>
  );
}

function Feedback({ feedback }: { feedback: DiaryFeedback }) {
  const { t } = usePrefs();
  return (
    <section className="card stack" aria-label={t.diaryFeedbackTitle}>
      <h2 className="section-title" style={{ margin: 0 }}>
        {t.diaryFeedbackTitle}
      </h2>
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
                <SaveWordButton word={w} source="diary" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
