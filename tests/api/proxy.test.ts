// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const claims = vi.hoisted(() => ({ value: null as null | object, setCookies: false }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, opts: { cookies: { getAll: () => unknown; setAll: (cookies: unknown[], headers: Record<string, string>) => void } }) => ({
    auth: {
      getClaims: async () => {
        opts.cookies.getAll();
        if (claims.setCookies) {
          opts.cookies.setAll([{ name: "sb-test-auth-token", value: "refreshed", options: { path: "/" } }], {
            "Cache-Control": "private, no-store",
          });
        }
        return { data: claims.value ? { claims: claims.value } : null };
      },
    },
  }),
}));

const req = (path: string) => new NextRequest(new URL(path, "http://localhost:3000"));

async function load() {
  vi.resetModules();
  const { proxy, config } = await import("@/proxy");
  return { proxy, config };
}

beforeEach(() => {
  claims.value = null;
  claims.setCookies = false;
});

afterEach(() => vi.unstubAllEnvs());

describe("proxy", () => {
  it("sends signed-out visitors to login", async () => {
    const { proxy } = await load();
    const res = await proxy(req("/perfil?x=1"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it.each(["/login", "/auth/callback", "/offline", "/setup"])("lets signed-out visitors open %s", async (path) => {
    const { proxy } = await load();
    const res = await proxy(req(path));
    expect(res.headers.get("location")).toBeNull();
  });

  it("does not treat look-alike paths as public", async () => {
    const { proxy } = await load();
    const res = await proxy(req("/loginx"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("lets signed-in users through and refreshes the cookie", async () => {
    claims.value = { sub: "u1" };
    claims.setCookies = true;
    const { proxy } = await load();
    const res = await proxy(req("/"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get("sb-test-auth-token")?.value).toBe("refreshed");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("sends signed-in users away from login", async () => {
    claims.value = { sub: "u1" };
    const { proxy } = await load();
    const res = await proxy(req("/login"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("shows the setup page when Supabase keys are missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { proxy } = await load();
    expect((await proxy(req("/"))).headers.get("location")).toBe("http://localhost:3000/setup");
    expect((await proxy(req("/setup"))).headers.get("location")).toBeNull();
  });

  it("skips static files and PWA files", async () => {
    const { config } = await load();
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/perfil")).toBe(true);
    expect(matcher.test("/")).toBe(true);
    for (const path of ["/sw.js", "/manifest.webmanifest", "/icons/icon-192.png", "/_next/static/a.js", "/x.png"]) {
      expect(matcher.test(path), path).toBe(false);
    }
  });
});
