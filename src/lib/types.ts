import type { Level } from "./prefs";

export type Correction = { original: string; fixed: string; explanation: string };
export type NewWord = { term: string; translation: string };

/** What the AI says about a diary page. */
export type DiaryFeedback = {
  corrected: string;
  corrections: Correction[];
  newWords: NewWord[];
};

export type DiaryEntry = {
  id: string;
  entry_date: string;
  content: string;
  feedback: DiaryFeedback | null;
  updated_at?: string;
};

export type VocabularySource = "diary" | "reading" | "manual";

export type VocabularyItem = {
  id: string;
  term: string;
  translation: string | null;
  meaning: string | null;
  ipa: string | null;
  example: string | null;
  source: VocabularySource;
  created_at: string;
};

export type ReadingKind = "text" | "article" | "book";

export type Question = { question: string; options: string[]; answer: number };

export type Reading = {
  id: string;
  level: Level;
  kind: ReadingKind;
  title: string;
  body: string;
  questions: Question[];
  /** Minutes to read, rounded up. */
  minutes?: number;
  /** True for texts the AI wrote for this user. */
  generated?: boolean;
};

export type WordInfo = {
  term: string;
  ipa: string | null;
  translation: string | null;
  meaning: string | null;
};
