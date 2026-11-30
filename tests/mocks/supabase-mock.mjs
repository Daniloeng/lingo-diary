// A small in-memory fake of Supabase Auth (GoTrue) and PostgREST, enough for
// the integration and e2e tests. It is never used in production.
import crypto from "node:crypto";
import http from "node:http";

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

export const TEST_PASSWORD = "secret123";

function makeJwt(user) {
  const header = b64({ alg: "HS256", typ: "JWT" });
  const now = Math.floor(Date.now() / 1000);
  const payload = b64({
    sub: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    iat: now,
    exp: now + 3600,
    session_id: crypto.randomUUID(),
  });
  const sig = crypto.createHmac("sha256", "test-secret").update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

function freshState() {
  return { users: new Map(), profiles: new Map(), tokens: new Map(), codes: new Map(), requests: [] };
}

export function createMockSupabase() {
  let state = freshState();

  function addUser({ email, password = TEST_PASSWORD, fullName = null, meta = {} }) {
    const user = {
      id: crypto.randomUUID(),
      aud: "authenticated",
      role: "authenticated",
      email,
      user_metadata: { full_name: fullName, ...meta },
      app_metadata: { provider: "email" },
      created_at: new Date().toISOString(),
    };
    state.users.set(email, { user, password });
    // Same behaviour as the handle_new_user trigger in the migration.
    state.profiles.set(user.id, {
      id: user.id,
      display_name: fullName,
      ui_lang: ["pt", "en"].includes(meta.ui_lang) ? meta.ui_lang : null,
      theme: ["light", "dark"].includes(meta.theme) ? meta.theme : null,
      level: null,
    });
    return user;
  }

  function session(user) {
    const access = makeJwt(user);
    state.tokens.set(access, user);
    const refresh = crypto.randomUUID();
    state.tokens.set(`refresh:${refresh}`, user);
    return {
      access_token: access,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: refresh,
      user,
    };
  }

  function userFromAuth(req) {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    return state.tokens.get(token) ?? null;
  }

  const handler = (req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "*",
        "Content-Type": "application/json",
      };
      const send = (status, data) => {
        res.writeHead(status, headers);
        res.end(data === undefined ? "" : JSON.stringify(data));
      };
      if (req.method === "OPTIONS") return send(204);

      const url = new URL(req.url, "http://localhost");
      const json = body ? JSON.parse(body) : {};
      state.requests.push({ method: req.method, path: url.pathname, search: url.search, body: json });

      // ---- test helpers ----
      if (url.pathname === "/__reset") {
        state = freshState();
        return send(200, { ok: true });
      }
      if (url.pathname === "/__seed") {
        const user = addUser(json);
        return send(200, user);
      }
      if (url.pathname === "/__profiles") return send(200, [...state.profiles.values()]);
      if (url.pathname === "/__oauth" || url.pathname === "/auth/v1/authorize") {
        // Stands in for Google: sends the browser back with a one-time code.
        const code = crypto.randomUUID();
        const email = "google.user@example.com";
        const existing = state.users.get(email)?.user ?? addUser({ email, fullName: "Google User" });
        state.codes.set(code, existing);
        const redirectTo = url.searchParams.get("redirect_to");
        res.writeHead(302, { Location: `${redirectTo}?code=${code}` });
        return res.end();
      }

      // ---- auth ----
      if (url.pathname === "/auth/v1/token") {
        const grant = url.searchParams.get("grant_type");
        if (grant === "password") {
          const entry = state.users.get(json.email);
          if (!entry || entry.password !== json.password) {
            return send(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
          }
          return send(200, session(entry.user));
        }
        if (grant === "pkce") {
          const user = state.codes.get(json.auth_code);
          if (!user) return send(400, { error_code: "bad_code_verifier", msg: "invalid code" });
          state.codes.delete(json.auth_code);
          return send(200, session(user));
        }
        if (grant === "refresh_token") {
          const user = state.tokens.get(`refresh:${json.refresh_token}`);
          if (!user) return send(400, { error_code: "refresh_token_not_found", msg: "bad refresh" });
          return send(200, session(user));
        }
        return send(400, { msg: "unsupported grant" });
      }
      if (url.pathname === "/auth/v1/signup") {
        if (state.users.has(json.email)) return send(422, { error_code: "user_already_exists", msg: "User already registered" });
        const user = addUser({ email: json.email, password: json.password, fullName: json.data?.full_name ?? null, meta: json.data ?? {} });
        // E-mail confirmation on: no session until the link is opened.
        return send(200, { ...user, identities: [{}] });
      }
      if (url.pathname === "/auth/v1/user") {
        const user = userFromAuth(req);
        return user ? send(200, user) : send(401, { msg: "invalid JWT" });
      }
      if (url.pathname === "/auth/v1/logout") return send(204);

      // ---- PostgREST ----
      if (url.pathname === "/rest/v1/profiles") {
        const user = userFromAuth(req);
        if (!user) return send(401, { message: "JWT required" });
        // Row level security: only the caller's own row.
        let row = state.profiles.get(user.id) ?? null;
        if (req.method === "PATCH") {
          if (row) Object.assign(row, json);
          return send(204);
        }
        if (req.method === "POST") {
          row = { id: user.id, display_name: null, ui_lang: null, theme: null, level: null, ...(row ?? {}), ...json };
          state.profiles.set(user.id, row);
        }
        const one = (req.headers.accept || "").includes("vnd.pgrst.object");
        if (one) return row ? send(200, row) : send(406, { message: "no rows" });
        return send(200, row ? [row] : []);
      }

      send(404, {});
    });
  };

  const server = http.createServer(handler);

  return {
    server,
    get state() {
      return state;
    },
    addUser,
    reset: () => (state = freshState()),
    listen: (port = 0) =>
      new Promise((resolve) =>
        server.listen(port, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`)),
      ),
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

// `node tests/mocks/supabase-mock.mjs 54321` runs it on its own (used by e2e).
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2] || 54321);
  createMockSupabase()
    .listen(port)
    .then((url) => console.log(`Mock Supabase on ${url}`));
}
