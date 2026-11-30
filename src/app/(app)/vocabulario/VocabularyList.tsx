"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { api } from "@/lib/client/api";
import { canSpeak, speak, useBrowserCheck } from "@/lib/client/speech";
import type { VocabularyItem } from "@/lib/types";

const SOURCE_LABEL = { diary: "sourceDiary", reading: "sourceReading", manual: "sourceManual" } as const;

export function VocabularyList({ initial }: { initial: VocabularyItem[] }) {
  const { t } = usePrefs();
  const ttsSupported = useBrowserCheck(canSpeak);
  const [items, setItems] = useState(initial);
  const [term, setTerm] = useState("");
  const [translation, setTranslation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!term.trim()) return;
    setBusy(true);
    setError(false);
    try {
      const saved = await api<VocabularyItem>("/api/vocabulary", { body: { term, translation, source: "manual" } });
      setItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
      setTerm("");
      setTranslation("");
    } catch {
      setError(true);
    }
    setBusy(false);
  }

  async function remove(item: VocabularyItem) {
    setError(false);
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    try {
      await api(`/api/vocabulary/${item.id}`, { method: "DELETE" });
    } catch {
      setItems((prev) => [item, ...prev]);
      setError(true);
    }
  }

  return (
    <>
      <p className="muted small">
        {t.vocabSub} · {t.words(items.length)}
      </p>

      <form className="card stack" onSubmit={add} aria-label={t.vocabAdd}>
        <h2 className="section-title" style={{ margin: 0 }}>
          {t.vocabAdd}
        </h2>
        <label className="field">
          {t.vocabTerm}
          <input value={term} onChange={(e) => setTerm(e.target.value)} lang="en" maxLength={80} required />
        </label>
        <label className="field">
          {t.vocabTranslation}
          <input value={translation} onChange={(e) => setTranslation(e.target.value)} maxLength={200} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Icon name="plus" size={18} />
          {busy ? t.working : t.add}
        </button>
      </form>
      {error && <p className="notice error">{t.genericError}</p>}

      {items.length === 0 ? (
        <p className="muted small">{t.vocabEmpty}</p>
      ) : (
        <ul className="list" aria-label={t.vocab}>
          {items.map((item) => (
            <li key={item.id} className="card vocab-item">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div>
                  <strong lang="en">{item.term}</strong>
                  {item.ipa && <span className="muted small"> {item.ipa}</span>}
                </div>
                {item.translation && <div>{item.translation}</div>}
                {item.meaning && <div className="small muted">{item.meaning}</div>}
                {item.example && (
                  <div className="small muted" lang="en" style={{ fontStyle: "italic" }}>
                    “{item.example}”
                  </div>
                )}
                <span className="badge" style={{ marginTop: 6 }}>
                  {t[SOURCE_LABEL[item.source]]}
                </span>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {ttsSupported && (
                  <button type="button" className="icon-btn ghost" onClick={() => speak(item.term, { rate: 0.8 })} aria-label={`${t.listenWord}: ${item.term}`}>
                    <Icon name="volume" size={18} />
                  </button>
                )}
                <button type="button" className="icon-btn ghost" onClick={() => remove(item)} aria-label={`${t.remove}: ${item.term}`}>
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
