"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { SaveWordButton } from "@/components/SaveWordButton";
import { KIND_LABEL } from "@/content/readings";
import { api } from "@/lib/client/api";
import { canSpeak, speak, stopSpeaking, useBrowserCheck } from "@/lib/client/speech";
import type { Question, Reading, WordInfo } from "@/lib/types";

const WORD = /([\p{L}]+(?:['’-][\p{L}]+)*)/u;

/** Paragraphs, split into sentences, split into words and the text between them. */
export function tokenize(body: string) {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((paragraph) =>
      paragraph.split(/(?<=[.!?…])\s+/).map((sentence) =>
        sentence.split(WORD).map((part, i) => ({ text: part, isWord: i % 2 === 1 })),
      ),
    );
}

type Picked = { word: string; sentence: string };

export function Reader({ reading }: { reading: Reading }) {
  const { t } = usePrefs();
  const ttsSupported = useBrowserCheck(canSpeak);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const paragraphs = tokenize(reading.body);

  useEffect(() => () => stopSpeaking(), []);

  function toggleAudio() {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
    } else if (speak(`${reading.title}. ${reading.body}`, { rate: 0.9, onEnd: () => setPlaying(false) })) {
      setPlaying(true);
    }
  }

  return (
    <>
      <article className="card reader" lang="en">
        <div className="small muted">
          {reading.level} · {t[KIND_LABEL[reading.kind]]} · {t.minutes(reading.minutes ?? 1)}
          {reading.generated && <span className="badge" style={{ marginLeft: 8 }}>{t.generatedBadge}</span>}
        </div>
        <h2>{reading.title}</h2>
        <div className="bar">
          {ttsSupported ? (
            <button type="button" className="pill-btn" onClick={toggleAudio} aria-pressed={playing}>
              <Icon name={playing ? "stop" : "volume"} size={16} strokeWidth={2} />
              {playing ? t.stopListening : t.listenText}
            </button>
          ) : null}
          {ttsSupported ? (
            <Link href="/perfil#voz" className="link-btn small">
              {t.voiceChange}
            </Link>
          ) : (
            <span className="small muted">{t.ttsUnsupported}</span>
          )}
          <span className="small muted">{t.tapHint}</span>
        </div>
        {paragraphs.map((sentences, p) => (
          <p key={p}>
            {sentences.map((parts, s) => (
              <span key={s}>
                {s > 0 && " "}
                {parts.map((part, i) =>
                  part.isWord ? (
                    <button
                      key={i}
                      type="button"
                      className={picked?.word === part.text ? "word active" : "word"}
                      onClick={() => setPicked({ word: part.text, sentence: parts.map((x) => x.text).join("") })}
                    >
                      {part.text}
                    </button>
                  ) : (
                    part.text
                  ),
                )}
              </span>
            ))}
          </p>
        ))}
      </article>

      {picked && <WordSheet key={picked.word + picked.sentence} picked={picked} onClose={() => setPicked(null)} />}

      {reading.questions.length > 0 && <Questions questions={reading.questions} readingId={reading.id} />}
    </>
  );
}

function WordSheet({ picked, onClose }: { picked: Picked; onClose: () => void }) {
  const { t } = usePrefs();
  const [info, setInfo] = useState<WordInfo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    api<WordInfo>("/api/lookup", { body: picked })
      .then((data) => alive && setInfo(data))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [picked]);

  const found = info && (info.translation || info.meaning);

  return (
    <div className="word-sheet card" role="dialog" aria-label={picked.word}>
      <div className="bar" style={{ justifyContent: "space-between" }}>
        <div>
          <strong lang="en" style={{ fontSize: 20 }}>
            {info?.term ?? picked.word}
          </strong>
          {info?.ipa && <span className="muted"> {info.ipa}</span>}
        </div>
        <button type="button" className="icon-btn ghost" onClick={onClose} aria-label={t.close}>
          ✕
        </button>
      </div>
      {!info && !failed && <p className="small muted">{t.lookupLoading}</p>}
      {(failed || (info && !found)) && <p className="small muted">{t.lookupNotFound}</p>}
      {info?.translation && <p style={{ fontWeight: 600 }}>{info.translation}</p>}
      {info?.meaning && <p className="small muted">{info.meaning}</p>}
      <div className="bar">
        <button type="button" className="pill-btn" onClick={() => speak(info?.term ?? picked.word, { rate: 0.8 })}>
          <Icon name="volume" size={16} strokeWidth={2} />
          {t.listenWord}
        </button>
        {info && (
          <SaveWordButton
            word={{ term: info.term, translation: info.translation, meaning: info.meaning, ipa: info.ipa, example: picked.sentence }}
            source="reading"
          />
        )}
      </div>
    </div>
  );
}

function Questions({ questions, readingId }: { questions: Question[]; readingId: string }) {
  const { t } = usePrefs();
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const right = questions.filter((q, i) => answers[i] === q.answer).length;

  return (
    <section className="card stack" aria-label={t.questionsTitle}>
      <h2 className="section-title" style={{ margin: 0 }}>
        {t.questionsTitle}
      </h2>
      {questions.map((q, i) => (
        <fieldset key={i} className="question" disabled={checked}>
          <legend lang="en">
            {i + 1}. {q.question}
          </legend>
          {q.options.map((option, o) => (
            <label key={o} className="option">
              <input
                type="radio"
                name={`q${i}`}
                checked={answers[i] === o}
                onChange={() => setAnswers((prev) => prev.map((a, j) => (j === i ? o : a)))}
              />
              <span lang="en">{option}</span>
            </label>
          ))}
          {checked && (
            <p className="small" style={{ color: answers[i] === q.answer ? "var(--ok)" : "var(--warn)" }}>
              {answers[i] === q.answer ? t.rightAnswer : t.wrongAnswer(q.options[q.answer])}
            </p>
          )}
        </fieldset>
      ))}
      {checked ? (
        <div className="bar" style={{ justifyContent: "space-between" }}>
          <strong role="status">{t.score(right, questions.length)}</strong>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setAnswers(questions.map(() => null));
              setChecked(false);
            }}
          >
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setChecked(true);
            // Finishing the questions counts as today's reading activity.
            void api("/api/progress/log", { body: { kind: "reading", ref: readingId } }).catch(() => {});
          }}
          disabled={answers.some((a) => a === null)}
        >
          {t.check}
        </button>
      )}
    </section>
  );
}
