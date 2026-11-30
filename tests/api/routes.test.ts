// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as callback } from "@/app/auth/callback/route";
import { POST as signout } from "@/app/auth/signout/route";
import manifest from "@/app/manifest";

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), signOut: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));

const req = (url: string, init?: RequestInit) => new NextRequest(new URL(url, "http://localhost:3000"), init as never);

beforeEach(() => {
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});

describe("GET /auth/callback", () => {
  it("trades the code for a session and goes home", async () => {
    const res = await callback(req("/auth/callback?code=abc"));
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("follows a safe next path", async () => {
    const res = await callback(req("/auth/callback?code=abc&next=/perfil"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/perfil");
  });

  it.each(["//evil.com", "https://evil.com", "evil"])("ignores an unsafe next (%s)", async (next) => {
    const res = await callback(req(`/auth/callback?code=abc&next=${encodeURIComponent(next)}`));
    expect(res.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("sends back to login when the code is bad", async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { message: "bad" } });
    const res = await callback(req("/auth/callback?code=bad"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?error=callback");
  });

  it("sends back to login without a code", async () => {
    const res = await callback(req("/auth/callback"));
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?error=callback");
  });
});

describe("POST /auth/signout", () => {
  it("signs out and redirects to login with 303", async () => {
    const res = await signout(req("/auth/signout", { method: "POST" }));
    expect(auth.signOut).toHaveBeenCalled();
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });
});

describe("GET /manifest.webmanifest", () => {
  it("makes the app installable", () => {
    const m = manifest();
    expect(m).toMatchObject({ name: "Lingo Diary", start_url: "/", display: "standalone" });
    const sizes = m.icons!.map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(m.icons!.some((i) => i.purpose === "maskable")).toBe(true);
  });
});
