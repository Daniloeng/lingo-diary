// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  conversationReply,
  correctDiary,
  evaluateComprehension,
  generateReading,
  lookupWordWithAI,
  parseJson,
  summarizeConversation,
} from "@/lib/ai/features";
import { lookupWordFree } from "@/lib/dictionary";

const generate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/index", () => ({ generate }));

const answer = (data: unknown) => generate.mockResolvedValueOnce({ text: typeof data === "string" ? data : JSON.stringify(data) });

beforeEach(() => {
  generate.mockReset();
  vi.unstubAllGlobals();
});

describe("parseJson", () => {
  it("reads plain, fenced and wrapped JSON", () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseJson('Sure! {"a":3} Hope it helps')).toEqual({ a: 3 });
  });

  it("fails without an object", () => {
    expect(() => parseJson("no json")).toThrow("no JSON object");
  });
});

describe("correctDiary", () => {
  it("cleans the AI answer", async () => {
    answer({
      corrected: " Fixed. ",
      corrections: [{ original: "a", fixed: "b", explanation: 3 }, { original: "", fixed: "x" }, null],
      newWords: [{ term: "word", translation: "palavra" }, { term: "" }],
    });
    expect(await correctDiary("text", null, "pt")).toEqual({
      corrected: "Fixed.",
      corrections: [{ original: "a", fixed: "b", explanation: "" }],
      newWords: [{ term: "word", translation: "palavra" }],
    });
    expect(generate.mock.calls[0][0][0].content).toContain("CEFR level B1");
    expect(generate.mock.calls[0][0][0].content).toContain("Brazilian Portuguese");
  });

  it("keeps the original text when the AI gives none", async () => {
    answer({});
    expect(await correctDiary("my text", "C1", "en")).toEqual({ corrected: "my text", corrections: [], newWords: [] });
  });
});

describe("lookupWordWithAI", () => {
  it("fills missing fields", async () => {
    answer({ translation: "casa" });
    expect(await lookupWordWithAI("house", "A house.", "pt")).toEqual({ term: "house", ipa: null, translation: "casa", meaning: null });
  });
});

describe("generateReading", () => {
  it("keeps only valid questions", async () => {
    answer({
      title: "T",
      body: "B",
      questions: [
        { question: "ok", options: ["a", "b", "c"], answer: 2 },
        { question: "bad answer", options: ["a", "b"], answer: 5 },
        { question: "one option", options: ["a"], answer: 0 },
        { question: "", options: ["a", "b"], answer: 0 },
      ],
    });
    const r = await generateReading("A1", "text", "");
    expect(r.questions).toEqual([{ question: "ok", options: ["a", "b", "c"], answer: 2 }]);
    expect(generate.mock.calls[0][0][1].content).toBe("Topic: daily life");
  });

  it("fails without a title or body", async () => {
    answer({ title: "T", questions: "nope" });
    await expect(generateReading("A1", "book", "x")).rejects.toThrow("missing title or body");
  });
});

describe("lookupWordFree", () => {
  it("returns an empty entry on network errors and empty answers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(new Response("[]")));
    const empty = { term: "x", ipa: null, translation: null, meaning: null };
    expect(await lookupWordFree("x")).toEqual(empty);
    expect(await lookupWordFree("x")).toEqual(empty);
  });

  it("uses the top-level phonetic when there is one", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{ phonetic: "/x/", meanings: [] }]))));
    expect(await lookupWordFree("x")).toEqual({ term: "x", ipa: "/x/", translation: null, meaning: null });
  });
});

describe("phase 3 features", () => {
  it("clamps the comprehension score and keeps three missed points", async () => {
    answer({ score: 140, feedback: " Good ", missed: ["a", "", "b", "c", "d"] });
    expect(await evaluateComprehension("p", "a", "A1", "pt")).toEqual({ score: 100, feedback: "Good", missed: ["a", "b", "c"] });
    answer({ score: "x" });
    expect(await evaluateComprehension("p", "a", "A1", "en")).toEqual({ score: 0, feedback: "", missed: [] });
  });

  it("opens a conversation and fails on an empty reply", async () => {
    generate.mockResolvedValueOnce({ text: " Hi! " });
    expect(await conversationReply("A1", "Food", [])).toBe("Hi!");
    expect(generate.mock.calls[0][0][1].content).toContain("start the conversation");
    generate.mockResolvedValueOnce({ text: "  " });
    await expect(conversationReply("A1", "Food", [{ role: "user", content: "hi" }])).rejects.toThrow("empty");
  });

  it("sums up a conversation", async () => {
    answer({ summary: "S", corrections: "bad", newWords: [{ term: "x" }] });
    expect(await summarizeConversation("B2", "Work", [{ role: "user", content: "hi" }], "pt")).toEqual({
      summary: "S",
      corrections: [],
      newWords: [{ term: "x", translation: "" }],
    });
    expect(generate.mock.calls[0][0][1].content).toBe("Student: hi");
  });
});
