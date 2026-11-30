// @vitest-environment node
// Real @supabase/ssr clients talking to the in-memory Supabase fake.
import { NextRequest } from "next/server";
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
vi.mock("next/navigation", () => import("../mocks/next-navigation"));

const mock = createMockSupabase();

beforeAll(async () => {
  await mock.listen(54399);
});
afterAll(() => mock.close());
beforeEach(() => {
  mock.reset();
  jar.store.clear();
});

async function signIn(email: string) {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  expect(error).toBeNull();
}

describe("getSession", () => {
  it("redirects to login without a session", async () => {
    const { getSession } = await import("@/lib/profile");
    await expect(getSession()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("returns the user, the profile and the first name", async () => {
    mock.addUser({ email: "ana@example.com", fullName: "Ana Maria", meta: { ui_lang: "en" } });
    await signIn("ana@example.com");
    expect([...jar.store.keys()].some((k) => k.startsWith("sb-127-auth-token"))).toBe(true);

    vi.resetModules();
    const { getSession } = await import("@/lib/profile");
    const s = await getSession();
    expect(s.user.email).toBe("ana@example.com");
    expect(s.profile).toMatchObject({ display_name: "Ana Maria", ui_lang: "en", level: null });
    expect(s.name).toBe("Ana");
    expect(s.fullName).toBe("Ana Maria");
  });

  it("creates the profile row for an old account and names it from the e-mail", async () => {
    const user = mock.addUser({ email: "bia@example.com" });
    mock.state.profiles.delete(user.id);
    await signIn("bia@example.com");

    vi.resetModules();
    const { getSession } = await import("@/lib/profile");
    const s = await getSession();
    expect(mock.state.profiles.get(user.id)).toMatchObject({ id: user.id, display_name: null });
    expect(s.name).toBe("bia");
  });
});

describe("proxy with a real session cookie", () => {
  it("lets a signed-in request through and blocks one without cookies", async () => {
    mock.addUser({ email: "ana@example.com" });
    await signIn("ana@example.com");
    const { proxy } = await import("@/proxy");

    const signedIn = new NextRequest("http://localhost:3000/perfil", {
      headers: { cookie: [...jar.store.entries()].map(([k, v]) => `${k}=${v}`).join("; ") },
    });
    expect((await proxy(signedIn)).headers.get("location")).toBeNull();

    const anonymous = new NextRequest("http://localhost:3000/perfil");
    expect((await proxy(anonymous)).headers.get("location")).toBe("http://localhost:3000/login");
  });
});

describe("auth callback with a real client", () => {
  it("exchanges a Google code for a session cookie", async () => {
    const user = mock.addUser({ email: "google.user@example.com", fullName: "Google User" });
    mock.state.codes.set("code-1", user);
    // The browser stored this verifier when it started the Google sign-in.
    jar.store.set("sb-127-auth-token-code-verifier", JSON.stringify("verifier"));

    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(new NextRequest("http://localhost:3000/auth/callback?code=code-1"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/");
    expect(jar.store.has("sb-127-auth-token")).toBe(true);
  });

  it("refuses an unknown code", async () => {
    jar.store.set("sb-127-auth-token-code-verifier", JSON.stringify("verifier"));
    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(new NextRequest("http://localhost:3000/auth/callback?code=nope"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?error=callback");
  });
});

describe("sign out", () => {
  it("clears the session cookie", async () => {
    mock.addUser({ email: "ana@example.com" });
    await signIn("ana@example.com");
    const { POST } = await import("@/app/auth/signout/route");
    const res = await POST(new NextRequest("http://localhost:3000/auth/signout", { method: "POST" }));
    expect(res.status).toBe(303);
    expect(jar.store.has("sb-127-auth-token")).toBe(false);
    expect(mock.state.requests.some((r) => r.path === "/auth/v1/logout")).toBe(true);
  });
});
