// @vitest-environment node
// The Phase 3 API routes with real Supabase clients, the fake Supabase and a fake Gemini.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockSupabase, TEST_PASSWORD } from "../mocks/supabase-mock.mjs";

const jar = vi.hoisted(() => ({ store: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.store.has(name) ? { name, value: jar.store.get(name) } : undefined),
    getAll: () => [...jar.store.entries()].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => (value ? jar.store.set(name, value) : jar.store.delete(name)),
  }),
}));

const BASE = "http://127.0.0.1:54399";
const mock = createMockSupabase();

beforeAll(async () => {
  await mock.listen(54399);
});
afterAll(() => mock.close());
beforeEach(() => {
  mock.reset();
  jar.store.clear();
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_BASE_URL", BASE);
  vi.stubEnv("GROQ_API_KEY", "");
});

async function signIn(level: string | null = "A2") {
  const user = mock.addUser({ email: "ana@example.com" });
  mock.state.profiles.get(user.id)!.level = level;
  const { createClient } = await import("@/lib/supabase/server");
  const { error } = await (await createClient()).auth.signInWithPassword({ email: "ana@example.com", password: TEST_PASSWORD });
  expect(error).toBeNull();
  return user;
}

const post = (body: unknown) =>
  new Request("http://localhost:3000/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const lastSystemPrompt = () =>
  (mock.state.requests.filter((r) => r.path.includes("generateContent")).at(-1)!.body as {
    systemInstruction: { parts: { text: string }[] };
  }).systemInstruction.parts[0].text;

describe("every route needs a session", () => {
  it.each([
    ["listening", () => import("@/app/api/listening/check/route")],
    ["reply", () => import("@/app/api/conversation/reply/route")],
    ["finish", () => import("@/app/api/conversation/finish/route")],
  ])("%s answers 401", async (_n, load) => {
    const res = await (await load()).POST(post({}));
    expect(res.status).toBe(401);
  });
});

describe("listening check", () => {
  it("scores a dictation word by word and saves the attempt", async () => {
    const user = await signIn();
    const { POST } = await import("@/app/api/listening/check/route");
    const res = await POST(post({ itemId: "d-a1-1", answer: "i have a dog" }));
    const body = await res.json();
    expect(body.transcript).toBe("I have a small dog.");
    expect(body.dictation.words).toEqual([
      { text: "I", ok: true },
      { text: "have", ok: true },
      { text: "a", ok: true },
      { text: "small", ok: false },
      { text: "dog.", ok: true },
    ]);
    expect(body.score).toBe(80);
    expect(mock.state.tables.listening_attempts[0]).toMatchObject({
      user_id: user.id,
      item_id: "d-a1-1",
      level: "A1",
      mode: "dictation",
      score: 80,
      answer: "i have a dog",
    });
  });

  it("asks the AI about comprehension, in the app language", async () => {
    await signIn();
    jar.store.set("ld-lang", "en");
    const { POST } = await import("@/app/api/listening/check/route");
    const body = await (await POST(post({ itemId: "c-a1-1", answer: "Paula goes to the market" }))).json();
    expect(body).toMatchObject({ score: 90, feedback: { score: 90, feedback: "Você entendeu a ideia principal.", missed: ["the flowers"] } });
    expect(body.transcript).toContain("Every Saturday");
    expect(lastSystemPrompt()).toContain("CEFR A1");
    expect(lastSystemPrompt()).toContain("Write in English");
    expect(mock.state.tables.listening_attempts[0]).toMatchObject({ mode: "comprehension", score: 90 });
  });

  it("still shows the transcript when the AI fails or is missing", async () => {
    await signIn();
    const { POST } = await import("@/app/api/listening/check/route");
    const failed = await (await POST(post({ itemId: "c-b1-1", answer: "FAIL_AI" }))).json();
    expect(failed).toMatchObject({ feedback: null, error: "ai_failed", score: null });
    expect(failed.transcript).toContain("Manchester");

    vi.stubEnv("GEMINI_API_KEY", "");
    const none = await (await POST(post({ itemId: "c-b1-1", answer: "a train" }))).json();
    expect(none).toMatchObject({ error: "ai_unavailable", score: null });
    expect(mock.state.tables.listening_attempts).toHaveLength(2);
  });

  it.each([
    [{ itemId: "nope", answer: "x" }, 400],
    [{ itemId: "d-a1-1", answer: "  " }, 400],
    [{ itemId: "d-a1-1", answer: "a".repeat(2001) }, 413],
    ["{", 400],
  ])("refuses %j", async (body, status) => {
    await signIn();
    const { POST } = await import("@/app/api/listening/check/route");
    expect((await POST(post(body))).status).toBe(status);
  });
});

describe("conversation", () => {
  it("the AI opens the conversation at the user's level and answers", async () => {
    await signIn("C1");
    const { POST } = await import("@/app/api/conversation/reply/route");
    const first = await (await POST(post({ topic: "Travel", messages: [] }))).json();
    expect(first).toEqual({ reply: "Hi! What do you like to do at the weekend?" });
    expect(lastSystemPrompt()).toContain("CEFR C1");
    expect(lastSystemPrompt()).toContain("The topic is: Travel");

    const next = await POST(
      post({
        topic: "Travel",
        messages: [
          { role: "assistant", content: first.reply },
          { role: "user", content: "I go to the beach." },
        ],
      }),
    );
    expect((await next.json()).reply).toMatch(/^That sounds great!/);
  });

  it("uses B1 when the profile has no level", async () => {
    await signIn(null);
    const { POST } = await import("@/app/api/conversation/reply/route");
    await POST(post({ topic: "Food", messages: [] }));
    expect(lastSystemPrompt()).toContain("CEFR B1");
  });

  it.each([
    ["no topic", { topic: " ", messages: [] }],
    ["a bad role", { topic: "x", messages: [{ role: "system", content: "hi" }] }],
    ["an empty message", { topic: "x", messages: [{ role: "user", content: " " }] }],
    ["a long message", { topic: "x", messages: [{ role: "user", content: "a".repeat(1001) }] }],
    ["too many messages", { topic: "x", messages: Array.from({ length: 41 }, () => ({ role: "user", content: "hi" })) }],
    ["the AI's turn last", { topic: "x", messages: [{ role: "assistant", content: "hi" }] }],
    ["not a list", { topic: "x", messages: "hi" }],
  ])("reply refuses %s", async (_n, body) => {
    await signIn();
    const { POST } = await import("@/app/api/conversation/reply/route");
    expect((await POST(post(body))).status).toBe(400);
  });

  it("reply reports AI problems", async () => {
    await signIn();
    const { POST } = await import("@/app/api/conversation/reply/route");
    expect((await POST(post({ topic: "x", messages: [{ role: "user", content: "FAIL_AI" }] }))).status).toBe(502);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await POST(post({ topic: "x", messages: [] }))).status).toBe(503);
  });

  it("finishing sums up with corrections and saves the conversation", async () => {
    const user = await signIn();
    const { POST } = await import("@/app/api/conversation/finish/route");
    const messages = [
      { role: "assistant", content: "What did you do?" },
      { role: "user", content: "I go to the beach." },
    ];
    const res = await POST(post({ topic: "Weekend", messages }));
    expect(res.status).toBe(201);
    const { id } = await res.json();
    expect(mock.state.tables.conversations[0]).toMatchObject({
      id,
      user_id: user.id,
      topic: "Weekend",
      level: "A2",
      messages,
      summary: {
        summary: "Boa conversa! Pratique o passado.",
        corrections: [{ original: "I go", fixed: "I went", explanation: "Use o passado." }],
        newWords: [{ term: "weekend", translation: "fim de semana" }],
      },
    });
    expect(lastSystemPrompt()).toContain("Brazilian Portuguese");
  });

  it("finishing needs a message from the user and a working AI", async () => {
    await signIn();
    const { POST } = await import("@/app/api/conversation/finish/route");
    expect((await POST(post({ topic: "x", messages: [{ role: "assistant", content: "hi" }] }))).status).toBe(400);
    expect((await POST(post({ topic: "x", messages: [{ role: "user", content: "FAIL_AI" }] }))).status).toBe(502);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await POST(post({ topic: "x", messages: [{ role: "user", content: "hi" }] }))).status).toBe(503);
    expect(mock.state.tables.conversations).toHaveLength(0);
  });
});
