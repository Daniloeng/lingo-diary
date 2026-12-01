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

export type ListeningMode = "dictation" | "comprehension";

/** A short text the device reads aloud for a listening exercise. */
export type ListeningItem = { id: string; level: Level; title: string; text: string };

export type DictationResult = {
  /** Every word of the original, marked as heard or missed. */
  words: { text: string; ok: boolean }[];
  /** Words the person wrote that are not in the original. */
  extra: string[];
  score: number;
};

export type ComprehensionFeedback = { score: number; feedback: string; missed: string[] };

export type ConversationMessage = { role: "user" | "assistant"; content: string };

export type ConversationSummary = {
  summary: string;
  corrections: Correction[];
  newWords: NewWord[];
};

export type Conversation = {
  id: string;
  topic: string;
  level: Level | null;
  messages: ConversationMessage[];
  summary: ConversationSummary | null;
  created_at: string;
};

/** The three things checked in a picture description, 0-100 each. */
export type DescriptionScores = { language: number; cohesion: number; coherence: number };

/** What the AI says about a description of a picture. */
export type DescriptionFeedback = {
  score: number;
  scores: DescriptionScores;
  feedback: string;
  corrected: string;
  corrections: Correction[];
  /** Things in the picture the student could have mentioned. */
  missed: string[];
  newWords: NewWord[];
};
