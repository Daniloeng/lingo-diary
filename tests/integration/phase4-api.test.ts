// @vitest-environment node
// Flashcard reviews, daily goal and activity log with real Supabase clients and the fake Supabase.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dayKey } from "@/lib/progress";
import { createMockSupabase, TEST_PASSWORD } from "../mocks/supabase-mock.mjs";

const jar = vi.hoisted(() => ({ store: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.store.has(name) ? { name, value: jar.store.get(name) } : undefined),
    getAll: () => [...jar.store.entries()].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => (value ? jar.store.set(name, value) : jar.store.delete(name)),
  }),
}));

const mock = createMockSupabase();
const CARD = "11111111-1111-4111-8111-111111111111";

beforeAll(async () => {
  await mock.listen(54399);
});
afterAll(() => mock.close());
beforeEach(() => {
  mock.reset();
  jar.store.clear();
  jar.store.set("ld-tz", encodeURIComponent("America/Sao_Paulo"));
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GROQ_API_KEY", "");
});

async function signIn() {
  const user = mock.addUser({ email: "ana@example.com" });
  const { createClient } = await import("@/lib/supabase/server");
  const { error } = await (await createClient()).auth.signInWithPassword({ email: "ana@example.com", password: TEST_PASSWORD });
  expect(error).toBeNull();
  return user;
}

const req = (method: string, body?: unknown) =>
  new Request("http://localhost:3000/api", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const today = () => dayKey(new Date(), "America/Sao_Paulo");

describe("every route needs a session", () => {
  it("answers 401", async () => {
    const review = await import("@/app/api/vocabulary/[id]/review/route");
    const goal = await import("@/app/api/progress/goal/route");
    const log = await import("@/app/api/progress/log/route");
    expect((await review.POST(req("POST", {}), { params: Promise.resolve({ id: CARD }) })).status).toBe(401);
    expect((await goal.PUT(req("PUT", {}))).status).toBe(401);
    expect((await log.POST(req("POST", {}))).status).toBe(401);
  });
});

describe("flashcard review", () => {
  it("schedules the next review and logs the activity once a day", async () => {
    const user = await signIn();
    mock.state.tables.vocabulary.push({ id: CARD, user_id: user.id, term: "commute", interval_days: 0, ease: 2.5, reps: 0, lapses: 0 });
    const { POST } = await import("@/app/api/vocabulary/[id]/review/route");
    const params = { params: Promise.resolve({ id: CARD }) };

    const res = await POST(req("POST", { grade: "good" }), params);
    expect(res.status).toBe(200);
    expect(mock.state.tables.vocabulary[0]).toMatchObject({ interval_days: 1, reps: 1 });
    expect(Date.parse(String(mock.state.tables.vocabulary[0].due_at))).toBeGreaterThan(Date.now() + 23 * 3600_000);

    await POST(req("POST", { grade: "again" }), params);
    expect(mock.state.tables.vocabulary[0]).toMatchObject({ reps: 0, lapses: 1 });
    expect(mock.state.tables.study_log).toEqual([expect.objectContaining({ user_id: user.id, day: today(), kind: "review", ref: CARD })]);
  });

  it("refuses bad grades and unknown cards", async () => {
    const other = mock.addUser({ email: "bia@example.com" });
    mock.state.tables.vocabulary.push({ id: CARD, user_id: other.id, term: "secret" });
    await signIn();
    const { POST } = await import("@/app/api/vocabulary/[id]/review/route");
    expect((await POST(req("POST", { grade: "great" }), { params: Promise.resolve({ id: CARD }) })).status).toBe(400);
    // Someone else's card looks like it does not exist.
    expect((await POST(req("POST", { grade: "good" }), { params: Promise.resolve({ id: CARD }) })).status).toBe(404);
    expect((await POST(req("POST", { grade: "good" }), { params: Promise.resolve({ id: "x" }) })).status).toBe(404);
    expect(mock.state.tables.vocabulary[0]).not.toHaveProperty("reps", 1);
  });
});

describe("daily goal and activities", () => {
  it("saves the goal and reads it back in the progress", async () => {
    const user = await signIn();
    const { PUT } = await import("@/app/api/progress/goal/route");
    expect((await PUT(req("PUT", { goal: 0 }))).status).toBe(400);
    expect(await (await PUT(req("PUT", { goal: 5 }))).json()).toEqual({ goal: 5 });
    expect(mock.state.profiles.get(user.id)).toMatchObject({ daily_goal: 5 });

    const { createClient } = await import("@/lib/supabase/server");
    const { loadProgress } = await import("@/lib/progress-server");
    expect(await loadProgress(await createClient(), user.id)).toMatchObject({ goal: 5, today: 0, streak: 0 });
  });

  it("logs readings and the placement test from the browser, and studying across the app", async () => {
    const user = await signIn();
    const log = await import("@/app/api/progress/log/route");
    expect((await log.POST(req("POST", { kind: "reading", ref: "a1-my-morning" }))).status).toBe(204);
    await log.POST(req("POST", { kind: "reading", ref: "a1-my-morning" }));
    await log.POST(req("POST", { kind: "placement", ref: "test" }));
    expect((await log.POST(req("POST", { kind: "review", ref: "x" }))).status).toBe(400);
    expect((await log.POST(req("POST", { kind: "reading", ref: " " }))).status).toBe(400);

    const diary = await import("@/app/api/diary/route");
    await diary.PUT(req("PUT", { date: "2026-11-30", content: "Hello" }));
    await diary.PUT(req("PUT", { date: "2026-11-30", content: "" }));
    const listening = await import("@/app/api/listening/check/route");
    await listening.POST(req("POST", { itemId: "d-a1-1", answer: "I have a dog" }));

    expect(mock.state.tables.study_log.map((r) => `${r.kind}:${r.ref}`).sort()).toEqual([
      "diary:2026-11-30",
      "listening:d-a1-1",
      "placement:test",
      "reading:a1-my-morning",
    ]);

    const { createClient } = await import("@/lib/supabase/server");
    const { loadProgress } = await import("@/lib/progress-server");
    expect(await loadProgress(await createClient(), user.id)).toMatchObject({ goal: 3, today: 4, streak: 1 });
  });

  it("logging never breaks the study when the table is missing", async () => {
    await signIn();
    const { logActivity } = await import("@/lib/progress-server");
    const broken = { from: () => ({ upsert: () => Promise.reject(new Error("no table")) }) };
    await expect(logActivity(broken as never, "u1", "diary", "x")).resolves.toBeUndefined();
  });

  it("uses São Paulo time when the browser did not send a time zone", async () => {
    jar.store.delete("ld-tz");
    const { today: day } = await import("@/lib/progress-server");
    expect(await day()).toBe(today());
  });
});
