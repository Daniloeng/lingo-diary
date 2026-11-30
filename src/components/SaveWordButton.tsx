"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import type { VocabularySource } from "@/lib/types";
import { Icon } from "./Icon";
import { usePrefs } from "./PrefsProvider";

export type WordToSave = {
  term: string;
  translation?: string | null;
  meaning?: string | null;
  ipa?: string | null;
  example?: string | null;
};

/** Adds a word to the personal vocabulary. */
export function SaveWordButton({ word, source }: { word: WordToSave; source: VocabularySource }) {
  const { t } = usePrefs();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save() {
    setState("saving");
    try {
      await api("/api/vocabulary", { body: { ...word, source } });
      setState("saved");
    } catch {
      setState("error");
    }
  }

  return (
    <button
      type="button"
      className={state === "saved" ? "pill-btn ok" : "pill-btn"}
      onClick={save}
      disabled={state === "saving" || state === "saved"}
      aria-label={`${state === "saved" ? t.wordSaved : t.saveWord}: ${word.term}`}
      title={state === "error" ? t.genericError : undefined}
    >
      <Icon name={state === "saved" ? "check" : "plus"} size={16} strokeWidth={2} />
      {state === "saved" ? t.wordSaved : state === "error" ? t.tryAgain : t.saveWord}
    </button>
  );
}
