"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { api } from "@/lib/client/api";
import { canSpeak, speak, stopSpeaking, useBrowserCheck } from "@/lib/client/speech";
import type { ComprehensionFeedback, DictationResult, ListeningItem, ListeningMode } from "@/lib/types";

type CheckResult = {
  transcript: string;
  score: number | null;
  dictation?: DictationResult;
  feedback?: ComprehensionFeedback | null;
  error?: string;
};

export function ListeningPractice({ mode, items }: { mode: ListeningMode; items: ListeningItem[] }) {
  const { t } = usePrefs();
  const ttsSupported = useBrowserCheck(canSpeak);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const item = items[index];
  const dictation = mode === "dictation";

  useEffect(() => () => stopSpeaking(), []);

  async function check(event: React.FormEvent) {
    event.preventDefault();
    if (!answer.trim()) return;
    setBusy(true);
    setFailed(false);
    try {
      setResult(await api<CheckResult>("/api/listening/check", { body: { itemId: item.id, answer } }));
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  function next() {
    stopSpeaking();
    setIndex((i) => (i + 1) % items.length);
    setAnswer("");
    setResult(null);
  }

  return (
    <section className="card stack" aria-label={dictation ? t.modeDictation : t.modeComprehension}>
      <div className="bar" style={{ justifyContent: "space-between" }}>
        <strong>{dictation ? t.sentenceOf(index + 1, items.length) : t.passageOf(index + 1, items.length)}</strong>
        {!dictation && (
          <span className="small muted" lang="en">
            {item.title}
          </span>
        )}
      </div>
      <p className="small muted">{dictation ? t.dictationHelp : t.comprehensionHelp}</p>

      {ttsSupported ? (
        <div className="bar">
          <button type="button" className="btn btn-primary" onClick={() => speak(item.text, { rate: 0.95 })}>
            <Icon name="volume" size={18} />
            {t.play}
          </button>
          <button type="button" className="btn" onClick={() => speak(item.text, { rate: 0.6 })}>
            {t.playSlow}
          </button>
        </div>
      ) : (
        <p className="notice error">{t.ttsUnsupported}</p>
      )}

      <form className="stack" onSubmit={check}>
        <label className="sr-only" htmlFor="listening-answer">
          {t.yourAnswer}
        </label>
        <textarea
          id="listening-answer"
          className="diary-text short"
          lang={dictation ? "en" : undefined}
          value={answer}
          maxLength={2000}
          readOnly={!!result}
          placeholder={dictation ? t.dictationPlaceholder : t.comprehensionPlaceholder}
          onChange={(e) => setAnswer(e.target.value)}
        />
        {result ? (
          <button type="button" className="btn btn-primary" onClick={next}>
            {t.next}
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={busy || !answer.trim()}>
            {busy ? t.checking : t.check}
          </button>
        )}
      </form>
      {failed && <p className="notice error">{t.genericError}</p>}

      {result && <Result result={result} />}
    </section>
  );
}

function Result({ result }: { result: CheckResult }) {
  const { t } = usePrefs();
  return (
    <div className="stack result" role="status">
      {result.score !== null && <div className="score">{t.scoreLabel(result.score)}</div>}
      {result.dictation && (
        <p lang="en" className="diff">
          {result.dictation.words.map((w, i) => (
            <span key={i}>
              {i > 0 && " "}
              {w.ok ? <span className="hit">{w.text}</span> : <del>{w.text}</del>}
            </span>
          ))}
        </p>
      )}
      {result.dictation && result.dictation.extra.length > 0 && (
        <p className="small muted">
          {t.extraWords}: <span lang="en">{result.dictation.extra.join(", ")}</span>
        </p>
      )}
      {result.feedback && (
        <>
          <p>{result.feedback.feedback}</p>
          {result.feedback.missed.length > 0 && (
            <div>
              <div className="stat-label">{t.missedPoints}</div>
              <ul className="small">
                {result.feedback.missed.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {result.error && <p className="small muted">{result.error === "ai_failed" ? t.aiFailed : t.noAiFeedback}</p>}
      {!result.dictation && (
        <div>
          <div className="stat-label">{t.transcript}</div>
          <p lang="en" className="corrected">
            {result.transcript}
          </p>
        </div>
      )}
    </div>
  );
}
