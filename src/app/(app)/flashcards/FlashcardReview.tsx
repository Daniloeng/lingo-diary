"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { api } from "@/lib/client/api";
import { canSpeak, speak, useBrowserCheck } from "@/lib/client/speech";
import type { Grade } from "@/lib/srs";
import type { VocabularyItem } from "@/lib/types";

const GRADE_LABEL = { again: "gradeAgain", hard: "gradeHard", good: "gradeGood", easy: "gradeEasy" } as const;

export function FlashcardReview({ cards, total }: { cards: VocabularyItem[]; total: number }) {
  const { t } = usePrefs();
  const ttsSupported = useBrowserCheck(canSpeak);
  // Cards marked "again" go back to the end of today's queue.
  const [queue, setQueue] = useState(cards);
  const [done, setDone] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const card = queue[0];

  async function grade(g: Grade) {
    setBusy(true);
    setError(false);
    try {
      await api(`/api/vocabulary/${card.id}/review`, { body: { grade: g } });
      setQueue((q) => (g === "again" ? [...q.slice(1), q[0]] : q.slice(1)));
      if (g !== "again") setDone((n) => n + 1);
      setFlipped(false);
    } catch {
      setError(true);
    }
    setBusy(false);
  }

  if (total === 0) {
    return (
      <section className="card empty">
        <p>{t.noCards}</p>
        <Link href="/leituras" className="btn btn-primary">
          {t.read}
        </Link>
      </section>
    );
  }

  if (!card) {
    return (
      <section className="card empty" role="status">
        <div className="module-icon">
          <Icon name="check" size={28} />
        </div>
        <h2>{t.reviewDone}</h2>
        <p>{t.reviewDoneSub}</p>
        <Link href="/vocabulario" className="btn">
          {t.vocab}
        </Link>
      </section>
    );
  }

  return (
    <>
      <p className="small muted">
        {t.cardOf(done + 1, done + queue.length)} · {t.dueCount(queue.length)}
      </p>
      <section className="card flashcard" aria-label={t.flashcards}>
        <div className="bar" style={{ justifyContent: "center" }}>
          <strong lang="en" className="flash-term">
            {card.term}
          </strong>
          {ttsSupported && (
            <button type="button" className="icon-btn ghost" onClick={() => speak(card.term, { rate: 0.8 })} aria-label={`${t.listenWord}: ${card.term}`}>
              <Icon name="volume" size={20} />
            </button>
          )}
        </div>
        {card.ipa && <div className="muted">{card.ipa}</div>}
        {flipped ? (
          <div className="stack flash-back">
            {card.translation && <div className="flash-translation">{card.translation}</div>}
            {card.meaning && <div className="small muted">{card.meaning}</div>}
            {card.example && (
              <div className="small muted" lang="en" style={{ fontStyle: "italic" }}>
                “{card.example}”
              </div>
            )}
          </div>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setFlipped(true)}>
            {t.showAnswer}
          </button>
        )}
      </section>
      {flipped && (
        <div className="grade-grid" role="group" aria-label={t.reviewNow}>
          {(["again", "hard", "good", "easy"] as const).map((g) => (
            <button key={g} type="button" className={`btn grade-${g}`} onClick={() => grade(g)} disabled={busy}>
              {t[GRADE_LABEL[g]]}
            </button>
          ))}
        </div>
      )}
      {error && <p className="notice error">{t.genericError}</p>}
    </>
  );
}
