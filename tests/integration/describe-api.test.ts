// @vitest-environment node
// The describe-images API route with real Supabase clients, the fake Supabase and a fake Gemini.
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


const lastGemini = () =>
  mock.state.requests.filter((r) => r.path.includes("generateContent")).at(-1)!.body as {
    contents: { parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] }[];
  };

describe("describe check", () => {
  it("needs a session", async () => {
    const { POST } = await import("@/app/api/describe/check/route");
    expect((await POST(post({ sceneId: "kitchen", answer: "x" }))).status).toBe(401);
  });

  it("sends the picture and the reference to the AI, saves the attempt and counts for the day", async () => {
    const user = await signIn("A2");
    const { POST } = await import("@/app/api/describe/check/route");
    const res = await POST(post({ sceneId: "kitchen", answer: "The woman is cook eggs in the kitchen." }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      score: 85,
      scores: { language: 60, cohesion: 80, coherence: 90 },
      corrected: "The woman is cooking eggs in the kitchen.",
      corrections: [{ original: "is cook", fixed: "is cooking" }],
      missed: ["the clock shows seven"],
      newWords: [{ term: "frying pan", translation: "frigideira" }],
    });
    expect(lastSystemPrompt()).toContain("CEFR A2");
    expect(lastSystemPrompt()).toContain("clock on the wall shows seven");
    expect(lastSystemPrompt()).toContain("Brazilian Portuguese");
    const image = lastGemini().contents[0].parts[1].inlineData!;
    expect(image.mimeType).toBe("image/jpeg");
    expect(Buffer.from(image.data, "base64").subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));

    expect(mock.state.tables.describe_attempts[0]).toMatchObject({
      user_id: user.id,
      scene_id: "kitchen",
      level: "A2",
      score: 85,
      answer: "The woman is cook eggs in the kitchen.",
    });
    expect(mock.state.tables.study_log[0]).toMatchObject({ kind: "describe", ref: "kitchen" });
  });

  it("uses the level the student picked and the app language", async () => {
    await signIn(null);
    jar.store.set("ld-lang", "en");
    const { POST } = await import("@/app/api/describe/check/route");
    const body = await (await POST(post({ sceneId: "park", level: "C1", answer: "A man walks his dog." }))).json();
    expect(body.scores.coherence).toBe(30);
    expect(lastSystemPrompt()).toContain("CEFR C1");
    expect(lastSystemPrompt()).toContain("interpret the mood");
    expect(lastSystemPrompt()).toContain("in English");
  });

  it("still checks against the reference when the picture cannot be read", async () => {
    await signIn();
    const { POST } = await import("@/app/api/describe/check/route");
    vi.spyOn(process, "cwd").mockReturnValue("/nowhere");
    const res = await POST(post({ sceneId: "rain", answer: "It is raining." }));
    vi.restoreAllMocks();
    expect(res.status).toBe(200);
    expect(lastGemini().contents[0].parts).toEqual([{ text: "Student's description: It is raining." }]);
  });

  it("reports a failing or missing AI without saving", async () => {
    await signIn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { POST } = await import("@/app/api/describe/check/route");
    const failed = await POST(post({ sceneId: "beach", answer: "FAIL_AI" }));
    expect(failed.status).toBe(502);
    expect(await failed.json()).toEqual({ error: "ai_failed" });

    vi.stubEnv("GEMINI_API_KEY", "");
    const none = await POST(post({ sceneId: "beach", answer: "Sun." }));
    expect(none.status).toBe(503);
    expect(mock.state.tables.describe_attempts).toHaveLength(0);
  });

  it.each([
    [{ sceneId: "nope", answer: "x" }, 400],
    [{ sceneId: "kitchen", answer: "  " }, 400],
    [{ sceneId: "kitchen", answer: "a".repeat(3001) }, 413],
    ["{", 400],
  ])("refuses %j", async (body, status) => {
    await signIn();
    const { POST } = await import("@/app/api/describe/check/route");
    expect((await POST(post(body))).status).toBe(status);
  });
});
