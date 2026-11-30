import "server-only";
import type { WordInfo } from "./types";

type Entry = {
  word?: string;
  phonetic?: string;
  phonetics?: { text?: string }[];
  meanings?: { definitions?: { definition?: string }[] }[];
};

/**
 * Free English dictionary (dictionaryapi.dev), used when no AI key is set.
 * It gives the pronunciation and an English definition, no translation.
 */
export async function lookupWordFree(word: string): Promise<WordInfo> {
  const empty: WordInfo = { term: word, ipa: null, translation: null, meaning: null };
  try {
    const res = await fetch(`${process.env.DICTIONARY_BASE_URL || "https://api.dictionaryapi.dev"}/api/v2/entries/en/${encodeURIComponent(word)}`, {
      next: { revalidate: 60 * 60 * 24 * 30 },
    });
    if (!res.ok) return empty;
    const [entry] = (await res.json()) as Entry[];
    if (!entry) return empty;
    return {
      term: entry.word || word,
      ipa: entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || null,
      translation: null,
      meaning: entry.meanings?.[0]?.definitions?.[0]?.definition || null,
    };
  } catch {
    return empty;
  }
}
