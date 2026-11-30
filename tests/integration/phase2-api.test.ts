// @vitest-environment node
// The Phase 2 API routes with real Supabase clients, the fake Supabase and a fake Gemini.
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
  vi.stubEnv("DICTIONARY_BASE_URL", BASE);
});

async function signIn(email = "ana@example.com") {
  const user = mock.addUser({ email });
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  expect(error).toBeNull();
  return user;
}

const req = (method: string, body?: unknown) =>
  new Request("http://localhost:3000/api", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

describe("every route needs a session", () => {
  it.each([
    ["diary PUT", () => import("@/app/api/diary/route").then((m) => m.PUT(req("PUT", {})))],
    ["diary correct", () => import("@/app/api/diary/correct/route").then((m) => m.POST(req("POST", {})))],
    ["vocabulary GET", () => import("@/app/api/vocabulary/route").then((m) => m.GET())],
    ["vocabulary POST", () => import("@/app/api/vocabulary/route").then((m) => m.POST(req("POST", {})))],
    [
      "vocabulary DELETE",
      () =>
        import("@/app/api/vocabulary/[id]/route").then((m) =>
          m.DELETE(req("DELETE"), { params: Promise.resolve({ id: "x" }) }),
        ),
    ],
    ["lookup", () => import("@/app/api/lookup/route").then((m) => m.POST(req("POST", {})))],
    ["readings generate", () => import("@/app/api/readings/generate/route").then((m) => m.POST(req("POST", {})))],
  ])("%s answers 401", async (_name, call) => {
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });
});

describe("diary", () => {
  it("saves one page per day and updates it", async () => {
    const user = await signIn();
    const { PUT } = await import("@/app/api/diary/route");

    const first = await PUT(req("PUT", { date: "2026-11-30", content: "Hello" }));
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ entry_date: "2026-11-30", content: "Hello", feedback: null });

    mock.state.tables.diary_entries[0].feedback = { corrected: "Hello" };
    await PUT(req("PUT", { date: "2026-11-30", content: "Hello" }));
    expect(mock.state.tables.diary_entries[0].feedback).toEqual({ corrected: "Hello" });
    // Changing the text drops the old correction.
    await PUT(req("PUT", { date: "2026-11-30", content: "Hello again" }));
    expect(mock.state.tables.diary_entries).toHaveLength(1);
    expect(mock.state.tables.diary_entries[0].feedback).toBeNull();
    expect(mock.state.tables.diary_entries[0]).toMatchObject({ user_id: user.id, content: "Hello again" });
  });

  it.each([
    ["not JSON", "{"],
    ["a bad date", { date: "30/11/2026", content: "x" }],
    ["no content", { date: "2026-11-30" }],
  ])("refuses %s", async (_n, body) => {
    await signIn();
    const { PUT } = await import("@/app/api/diary/route");
    expect((await PUT(req("PUT", body))).status).toBe(400);
  });

  it("refuses a page that is too long", async () => {
    await signIn();
    const { PUT } = await import("@/app/api/diary/route");
    expect((await PUT(req("PUT", { date: "2026-11-30", content: "a".repeat(10_001) }))).status).toBe(413);
  });

  it("corrects a page with the AI and saves the feedback", async () => {
    const user = await signIn();
    mock.state.profiles.get(user.id)!.level = "A2";
    jar.store.set("ld-lang", "en");
    const { POST } = await import("@/app/api/diary/correct/route");

    const res = await POST(req("POST", { date: "2026-11-29", content: "Yesterday I go to the park." }));
    expect(res.status).toBe(200);
    const feedback = await res.json();
    expect(feedback).toEqual({
      corrected: "Yesterday I went to the park.",
      corrections: [{ original: "I go", fixed: "I went", explanation: "Use o passado: went." }],
      newWords: [{ term: "commute", translation: "trajeto" }],
    });
    expect(mock.state.tables.diary_entries[0]).toMatchObject({ entry_date: "2026-11-29", feedback });

    const sent = mock.state.requests.find((r) => r.path.includes("generateContent"))!.body as {
      systemInstruction: { parts: { text: string }[] };
    };
    expect(sent.systemInstruction.parts[0].text).toContain("CEFR level A2");
    expect(sent.systemInstruction.parts[0].text).toContain("explanation in English");
  });

  it("validates the page before calling the AI", async () => {
    await signIn();
    const { POST } = await import("@/app/api/diary/correct/route");
    expect((await POST(req("POST", { date: "2026-11-29", content: "   " }))).status).toBe(400);
    expect((await POST(req("POST", { date: "2026-11-29", content: "a".repeat(10_001) }))).status).toBe(413);
    expect(mock.state.requests.some((r) => r.path.includes("generateContent"))).toBe(false);
  });

  it("answers 502 when the AI fails and 503 when there is no AI", async () => {
    await signIn();
    const { POST } = await import("@/app/api/diary/correct/route");
    const failed = await POST(req("POST", { date: "2026-11-29", content: "FAIL_AI" }));
    expect(failed.status).toBe(502);
    expect(await failed.json()).toEqual({ error: "ai_failed" });
    expect(mock.state.tables.diary_entries).toHaveLength(0);

    vi.stubEnv("GEMINI_API_KEY", "");
    const none = await POST(req("POST", { date: "2026-11-29", content: "Hi" }));
    expect(none.status).toBe(503);
  });
});

describe("vocabulary", () => {
  it("adds, lists, updates and deletes the user's words only", async () => {
    const other = mock.addUser({ email: "bia@example.com" });
    mock.state.tables.vocabulary.push({ id: "0b9c1a1e-1111-4222-8333-444455556666", user_id: other.id, term: "secret", created_at: "2026-01-01" });
    await signIn();
    const route = await import("@/app/api/vocabulary/route");
    const one = await import("@/app/api/vocabulary/[id]/route");

    const created = await route.POST(req("POST", { term: "  Commute ", translation: "trajeto", source: "diary" }));
    expect(created.status).toBe(201);
    const word = await created.json();
    expect(word).toMatchObject({ term: "commute", translation: "trajeto", source: "diary", meaning: null });

    const again = await route.POST(req("POST", { term: "commute", meaning: "a trip to work", source: "weird" }));
    expect(await again.json()).toMatchObject({ id: word.id, meaning: "a trip to work", source: "manual" });

    const list = await (await route.GET()).json();
    expect(list.map((w: { term: string }) => w.term)).toEqual(["commute"]);

    const gone = await one.DELETE(req("DELETE"), { params: Promise.resolve({ id: word.id }) });
    expect(gone.status).toBe(204);
    // Someone else's word is not touched.
    await one.DELETE(req("DELETE"), { params: Promise.resolve({ id: "0b9c1a1e-1111-4222-8333-444455556666" }) });
    expect(mock.state.tables.vocabulary.map((w) => w.id)).toEqual(["0b9c1a1e-1111-4222-8333-444455556666"]);
    expect((await one.DELETE(req("DELETE"), { params: Promise.resolve({ id: "x" }) })).status).toBe(404);
  });

  it("needs a term", async () => {
    await signIn();
    const { POST } = await import("@/app/api/vocabulary/route");
    expect((await POST(req("POST", { term: "  " }))).status).toBe(400);
    expect((await POST(req("POST", "nope"))).status).toBe(400);
  });
});

describe("lookup", () => {
  it("explains a word with the AI", async () => {
    await signIn();
    const { POST } = await import("@/app/api/lookup/route");
    const res = await POST(req("POST", { word: "Commute", sentence: "The commute is long." }));
    expect(await res.json()).toEqual({
      term: "commute",
      ipa: "/commute/",
      translation: "tradução de commute",
      meaning: "Significado de commute.",
    });
  });

  it("uses the free dictionary without AI, or when the AI fails", async () => {
    await signIn();
    const { POST } = await import("@/app/api/lookup/route");
    const failing = await POST(req("POST", { word: "Park", sentence: "FAIL_AI" }));
    expect(await failing.json()).toMatchObject({ term: "park", meaning: "A definition of park." });

    vi.stubEnv("GEMINI_API_KEY", "");
    const free = await POST(req("POST", { word: "Tree" }));
    expect(await free.json()).toEqual({ term: "tree", ipa: "/tree/", translation: null, meaning: "A definition of tree." });
    const unknown = await POST(req("POST", { word: "unknownword" }));
    expect(await unknown.json()).toEqual({ term: "unknownword", ipa: null, translation: null, meaning: null });
  });

  it("refuses something that is not a word", async () => {
    await signIn();
    const { POST } = await import("@/app/api/lookup/route");
    expect((await POST(req("POST", { word: "<script>" }))).status).toBe(400);
    expect((await POST(req("POST", {}))).status).toBe(400);
  });
});

describe("readings", () => {
  it("writes a reading with the AI and saves it for the user", async () => {
    const user = await signIn();
    const { POST } = await import("@/app/api/readings/generate/route");
    const res = await POST(req("POST", { level: "B1", kind: "article", topic: "football" }));
    expect(res.status).toBe(201);
    const { id } = await res.json();
    expect(mock.state.tables.readings[0]).toMatchObject({
      id,
      user_id: user.id,
      level: "B1",
      kind: "article",
      topic: "football",
      title: "A Story About football",
      questions: [{ question: "Is the end happy?", options: ["Yes", "No", "Maybe"], answer: 0 }],
    });
  });

  it("refuses a bad level or kind, and reports AI problems", async () => {
    await signIn();
    const { POST } = await import("@/app/api/readings/generate/route");
    expect((await POST(req("POST", { level: "Z9", kind: "text" }))).status).toBe(400);
    expect((await POST(req("POST", { level: "B1", kind: "poem" }))).status).toBe(400);
    expect((await POST(req("POST", { level: "B1", kind: "text", topic: "FAIL_AI" }))).status).toBe(502);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await POST(req("POST", { level: "B1", kind: "text" }))).status).toBe(503);
  });
});
