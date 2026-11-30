import "server-only";
import type { Locale } from "../i18n/dictionaries";
import type { Level } from "../prefs";
import type { DiaryFeedback, Question, ReadingKind, WordInfo } from "../types";
import { generate } from "./index";

const LANGUAGE: Record<Locale, string> = { pt: "Brazilian Portuguese", en: "English" };

/** Reads a JSON object out of a model answer, with or without a ``` fence. */
export function parseJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("AI answer had no JSON object");
  return JSON.parse(raw.slice(start, end + 1)) as T;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function correctDiary(text: string, level: Level | null, locale: Locale): Promise<DiaryFeedback> {
  const result = await generate(
    [
      {
        role: "system",
        content:
          `You are a kind English teacher. The student is at CEFR level ${level ?? "B1"}. ` +
          `Correct the student's diary text. Keep their meaning and voice. ` +
          `Write every explanation in ${LANGUAGE[locale]}, short and simple. ` +
          `Answer only with JSON: {"corrected": string, "corrections": [{"original": string, "fixed": string, "explanation": string}], ` +
          `"newWords": [{"term": string, "translation": string}]}. ` +
          `"corrections" lists only real mistakes (max 8). "newWords" has up to 5 useful words from the corrected text, ` +
          `with translation into ${LANGUAGE.pt}.`,
      },
      { role: "user", content: text },
    ],
    { json: true, temperature: 0.2, maxTokens: 1500 },
  );
  const data = parseJson<Partial<DiaryFeedback>>(result.text);
  return {
    corrected: str(data.corrected) || text,
    corrections: (Array.isArray(data.corrections) ? data.corrections : [])
      .map((c) => ({ original: str(c?.original), fixed: str(c?.fixed), explanation: str(c?.explanation) }))
      .filter((c) => c.original && c.fixed),
    newWords: (Array.isArray(data.newWords) ? data.newWords : [])
      .map((w) => ({ term: str(w?.term), translation: str(w?.translation) }))
      .filter((w) => w.term),
  };
}

export async function lookupWordWithAI(word: string, sentence: string, locale: Locale): Promise<WordInfo> {
  const result = await generate(
    [
      {
        role: "system",
        content:
          `You are an English-${LANGUAGE.pt} dictionary for learners. Explain the word as used in the sentence. ` +
          `Answer only with JSON: {"term": string, "ipa": string, "translation": string, "meaning": string}. ` +
          `"term" is the dictionary form, "translation" is in ${LANGUAGE.pt}, "meaning" is one short sentence in ${LANGUAGE[locale]}.`,
      },
      { role: "user", content: `Word: ${word}\nSentence: ${sentence}` },
    ],
    { json: true, temperature: 0.1, maxTokens: 300 },
  );
  const data = parseJson<Partial<WordInfo>>(result.text);
  return {
    term: str(data.term) || word,
    ipa: str(data.ipa) || null,
    translation: str(data.translation) || null,
    meaning: str(data.meaning) || null,
  };
}

const KIND_PROMPT: Record<ReadingKind, string> = {
  text: "a short everyday story (120-220 words)",
  article: "a short informative article (150-250 words)",
  book: "the first chapter of a short fiction book (200-300 words)",
};

export async function generateReading(level: Level, kind: ReadingKind, topic: string) {
  const result = await generate(
    [
      {
        role: "system",
        content:
          `You write original English reading material for learners at CEFR level ${level}. ` +
          `Use only vocabulary and grammar suitable for ${level}. Write ${KIND_PROMPT[kind]}. ` +
          `Then write 3 multiple-choice comprehension questions with 3 options each. ` +
          `Answer only with JSON: {"title": string, "body": string, "questions": [{"question": string, "options": [string, string, string], "answer": number}]}. ` +
          `"answer" is the index (0-2) of the right option. Separate paragraphs in "body" with a blank line.`,
      },
      { role: "user", content: `Topic: ${topic || "daily life"}` },
    ],
    { json: true, temperature: 0.8, maxTokens: 2000 },
  );
  const data = parseJson<{ title?: unknown; body?: unknown; questions?: unknown }>(result.text);
  const title = str(data.title);
  const body = str(data.body);
  if (!title || !body) throw new Error("AI reading is missing title or body");
  const questions: Question[] = (Array.isArray(data.questions) ? data.questions : [])
    .map((q: { question?: unknown; options?: unknown; answer?: unknown }) => ({
      question: str(q?.question),
      options: Array.isArray(q?.options) ? q.options.map(str).filter(Boolean) : [],
      answer: Number(q?.answer),
    }))
    .filter((q) => q.question && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length);
  return { title, body, questions };
}
