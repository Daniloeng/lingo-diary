import "server-only";
import type { Locale } from "../i18n/dictionaries";
import type { Level } from "../prefs";
import type {
  ComprehensionFeedback,
  ConversationMessage,
  ConversationSummary,
  DescriptionFeedback,
  DiaryFeedback,
  Question,
  ReadingKind,
  WordInfo,
} from "../types";
import { generate } from "./index";
import type { ImageInput } from "./types";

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

const corrections = (list: unknown) =>
  (Array.isArray(list) ? list : [])
    .map((c) => ({ original: str(c?.original), fixed: str(c?.fixed), explanation: str(c?.explanation) }))
    .filter((c) => c.original && c.fixed);

const newWords = (list: unknown) =>
  (Array.isArray(list) ? list : []).map((w) => ({ term: str(w?.term), translation: str(w?.translation) })).filter((w) => w.term);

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
    corrections: corrections(data.corrections),
    newWords: newWords(data.newWords),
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

/** Checks what a learner understood from a passage they listened to. */
export async function evaluateComprehension(
  passage: string,
  answer: string,
  level: Level,
  locale: Locale,
): Promise<ComprehensionFeedback> {
  const result = await generate(
    [
      {
        role: "system",
        content:
          `You are an English teacher checking a listening comprehension exercise for a CEFR ${level} student. ` +
          `The student listened to the passage and wrote what they understood (in English or Portuguese). ` +
          `Judge only understanding of the content, not grammar. Write in ${LANGUAGE[locale]}, short and kind. ` +
          `Answer only with JSON: {"score": number, "feedback": string, "missed": [string]}. ` +
          `"score" is 0-100. "missed" lists up to 3 important points the student did not mention.`,
      },
      { role: "user", content: `Passage: ${passage}\n\nStudent's answer: ${answer}` },
    ],
    { json: true, temperature: 0.2, maxTokens: 600 },
  );
  const data = parseJson<{ score?: unknown; feedback?: unknown; missed?: unknown }>(result.text);
  const score = Math.round(Number(data.score));
  return {
    score: Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0,
    feedback: str(data.feedback),
    missed: (Array.isArray(data.missed) ? data.missed : []).map(str).filter(Boolean).slice(0, 3),
  };
}

const conversationRules = (level: Level, topic: string) =>
  `You are a friendly English conversation partner for a CEFR ${level} learner. The topic is: ${topic}. ` +
  `Use vocabulary and grammar suitable for ${level}. Keep each answer to 1-3 short sentences and usually end with a question ` +
  `to keep the conversation going. Do not correct the learner during the chat; just talk naturally. Always answer in English.`;

/** The AI's next message in a conversation. With no messages yet, it opens the conversation. */
export async function conversationReply(level: Level, topic: string, messages: ConversationMessage[]) {
  const result = await generate(
    [
      { role: "system", content: conversationRules(level, topic) },
      ...(messages.length ? messages : [{ role: "user" as const, content: "Please start the conversation with a question." }]),
    ],
    { temperature: 0.8, maxTokens: 300 },
  );
  const reply = result.text.trim();
  if (!reply) throw new Error("AI reply is empty");
  return reply;
}

/** Summary and corrections at the end of a conversation. */
export async function summarizeConversation(
  level: Level,
  topic: string,
  messages: ConversationMessage[],
  locale: Locale,
): Promise<ConversationSummary> {
  const transcript = messages.map((m) => `${m.role === "user" ? "Student" : "Partner"}: ${m.content}`).join("\n");
  const result = await generate(
    [
      {
        role: "system",
        content:
          `You are an English teacher. Write a summary of the conversation below for a CEFR ${level} student (topic: ${topic}). ` +
          `Write the summary and explanations in ${LANGUAGE[locale]}. Correct only the student's lines. ` +
          `Answer only with JSON: {"summary": string, "corrections": [{"original": string, "fixed": string, "explanation": string}], ` +
          `"newWords": [{"term": string, "translation": string}]}. "summary" has 2-3 sentences with what went well and what to practise. ` +
          `"corrections" lists real mistakes only (max 8). "newWords" has up to 5 useful words or phrases for this topic, translated into ${LANGUAGE.pt}.`,
      },
      { role: "user", content: transcript },
    ],
    { json: true, temperature: 0.2, maxTokens: 1500 },
  );
  const data = parseJson<Partial<Record<keyof ConversationSummary, unknown>>>(result.text);
  return { summary: str(data.summary), corrections: corrections(data.corrections), newWords: newWords(data.newWords) };
}

const percent = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
};

/**
 * Checks a learner's description of a picture: the English itself (words and
 * grammar), cohesion (how the sentences connect) and coherence with what the
 * picture shows. `details` is the reference for the picture; when `image` is
 * given, a model that can see sends it along as well.
 */
export async function evaluateDescription(
  scene: { details: string; task: string },
  answer: string,
  level: Level,
  locale: Locale,
  image?: ImageInput,
): Promise<DescriptionFeedback> {
  const result = await generate(
    [
      {
        role: "system",
        content:
          `You are a kind English teacher. A CEFR ${level} student looked at a picture and described it in English. ` +
          `The task was: ${scene.task}\n` +
          `What the picture shows (reference, written by the teacher): ${scene.details}\n` +
          `Judge three things from 0 to 100, with the standard expected at ${level}: ` +
          `"language" = correct words, spelling and grammar; "cohesion" = how well the sentences connect (linking words, pronouns, order); ` +
          `"coherence" = whether what they wrote matches the picture (penalise things that are not in it). ` +
          `"score" is the overall mark. Write "feedback" and every explanation in ${LANGUAGE[locale]}, short and encouraging (2-3 sentences). ` +
          `Answer only with JSON: {"score": number, "scores": {"language": number, "cohesion": number, "coherence": number}, "feedback": string, ` +
          `"corrected": string, "corrections": [{"original": string, "fixed": string, "explanation": string}], "missed": [string], ` +
          `"newWords": [{"term": string, "translation": string}]}. ` +
          `"corrected" is the student's text with mistakes fixed, keeping their ideas. "corrections" lists real mistakes only (max 8), ` +
          `including wrong statements about the picture. "missed" lists up to 3 things in the picture they could add, in English. ` +
          `"newWords" has up to 5 useful English words for this picture, translated into ${LANGUAGE.pt}.`,
      },
      { role: "user", content: `Student's description: ${answer}`, ...(image ? { images: [image] } : {}) },
    ],
    { json: true, temperature: 0.2, maxTokens: 1800 },
  );
  const data = parseJson<Record<string, unknown>>(result.text);
  const raw = (data.scores ?? {}) as Record<string, unknown>;
  const scores = { language: percent(raw.language), cohesion: percent(raw.cohesion), coherence: percent(raw.coherence) };
  const overall = Number(data.score);
  return {
    score: Number.isFinite(overall) ? percent(overall) : Math.round((scores.language + scores.cohesion + scores.coherence) / 3),
    scores,
    feedback: str(data.feedback),
    corrected: str(data.corrected) || answer,
    corrections: corrections(data.corrections),
    missed: (Array.isArray(data.missed) ? data.missed : []).map(str).filter(Boolean).slice(0, 3),
    newWords: newWords(data.newWords),
  };
}
