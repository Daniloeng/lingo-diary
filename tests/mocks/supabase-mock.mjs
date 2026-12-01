// A small in-memory fake of Supabase Auth (GoTrue), PostgREST and the Gemini
// API, enough for the integration and e2e tests. It is never used in production.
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

/** Tables owned by a user (row level security on user_id), with their unique keys. */
const TABLES = {
  diary_entries: { defaults: { feedback: null } },
  vocabulary: {
    defaults: {
      translation: null,
      meaning: null,
      ipa: null,
      example: null,
      source: "manual",
      interval_days: 0,
      ease: 2.5,
      reps: 0,
      lapses: 0,
      last_reviewed_at: null,
    },
  },
  readings: { defaults: { topic: null, questions: [] } },
  listening_attempts: { defaults: { score: null } },
  conversations: { defaults: { summary: null, messages: [] } },
  study_log: { defaults: {} },
  describe_attempts: { defaults: { score: null, feedback: null } },
};

function freshState() {
  return {
    users: new Map(),
    profiles: new Map(),
    tokens: new Map(),
    codes: new Map(),
    requests: [],
    tables: Object.fromEntries(Object.keys(TABLES).map((t) => [t, []])),
  };
}

/** PostgREST filters like `level=eq.B1`, ignoring the reserved query params. */
function filtersOf(url) {
  const reserved = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
  return [...url.searchParams.entries()]
    .filter(([k]) => !reserved.has(k))
    .map(([column, expr]) => {
      const [, op, value] = expr.match(/^(\w+)\.(.*)$/) ?? [];
      return { column, op, value };
    });
}

const OPS = {
  eq: (a, b) => String(a) === b,
  gte: (a, b) => String(a) >= b,
  lte: (a, b) => String(a) <= b,
};
const matches = (row, filters) => filters.every(({ column, op, value }) => (OPS[op] ? OPS[op](row[column], value) : true));

function sortRows(rows, order) {
  if (!order) return rows;
  const [column, dir] = order.split(".");
  return [...rows].sort((a, b) => (a[column] < b[column] ? -1 : a[column] > b[column] ? 1 : 0) * (dir === "desc" ? -1 : 1));
}

/** A fake Gemini answer, picked by what the system prompt asks for. */
function geminiAnswer(system, user) {
  if (system.includes("conversation partner")) {
    const turns = (user.match(/\n/g) ?? []).length;
    return user.includes("start the conversation") ? "Hi! What do you like to do at the weekend?" : `That sounds great! (${turns}) Tell me more.`;
  }
  if (system.includes("summary of the conversation")) {
    return {
      summary: "Boa conversa! Pratique o passado.",
      corrections: user.includes("I go") ? [{ original: "I go", fixed: "I went", explanation: "Use o passado." }] : [],
      newWords: [{ term: "weekend", translation: "fim de semana" }],
    };
  }
  if (system.includes("looked at a picture")) {
    const wrong = user.includes("dog");
    return {
      score: wrong ? 55 : 85,
      scores: { language: user.includes("is cook") ? 60 : 90, cohesion: 80, coherence: wrong ? 30 : 90 },
      feedback: wrong ? "Não há cachorro na imagem." : "Boa descrição da cena!",
      corrected: user.replace("Student's description: ", "").replace("is cook", "is cooking"),
      corrections: user.includes("is cook") ? [{ original: "is cook", fixed: "is cooking", explanation: "Use o present continuous." }] : [],
      missed: ["the clock shows seven"],
      newWords: [{ term: "frying pan", translation: "frigideira" }],
    };
  }
  if (system.includes("listening comprehension")) {
    return { score: user.includes("market") ? 90 : 40, feedback: "Você entendeu a ideia principal.", missed: ["the flowers"] };
  }
  if (system.includes("diary text")) {
    return {
      corrected: user.replace(/\bI go\b/g, "I went"),
      corrections: user.includes("I go") ? [{ original: "I go", fixed: "I went", explanation: "Use o passado: went." }] : [],
      newWords: [{ term: "commute", translation: "trajeto" }],
    };
  }
  if (system.includes("dictionary")) {
    const word = (user.match(/Word: (.*)/)?.[1] ?? "").trim().toLowerCase();
    return { term: word, ipa: `/${word}/`, translation: `tradução de ${word}`, meaning: `Significado de ${word}.` };
  }
  if (system.includes("reading material")) {
    const topic = (user.match(/Topic: (.*)/)?.[1] ?? "").trim();
    return {
      title: `A Story About ${topic}`,
      body: `This is a short story about ${topic}.\n\nThe end is happy.`,
      questions: [{ question: "Is the end happy?", options: ["Yes", "No", "Maybe"], answer: 0 }],
    };
  }
  return { text: "ok" };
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
      if (url.pathname === "/__rows") {
        // Inserts rows straight into a table, for tests that need data ready.
        const rows = json.rows.map((r) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...TABLES[json.table].defaults, ...r }));
        state.tables[json.table].push(...rows);
        return send(200, rows);
      }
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

      // ---- Gemini ----
      const gemini = url.pathname.match(/^\/v1beta\/models\/[^/:]+:generateContent$/);
      if (gemini) {
        const system = json.systemInstruction?.parts?.map((p) => p.text).join("") ?? "";
        const user = json.contents?.map((c) => c.parts.map((p) => p.text ?? "").join("")).join("\n") ?? "";
        if (user.includes("FAIL_AI")) return send(500, { error: { message: "boom" } });
        const answer = geminiAnswer(system, user);
        const text = typeof answer === "string" ? answer : "```json\n" + JSON.stringify(answer) + "\n```";
        return send(200, { candidates: [{ content: { parts: [{ text }] } }] });
      }
      // ---- Free dictionary (dictionaryapi.dev) ----
      const dict = url.pathname.match(/^\/api\/v2\/entries\/en\/(.+)$/);
      if (dict) {
        const word = decodeURIComponent(dict[1]);
        if (word === "unknownword") return send(404, { title: "No Definitions Found" });
        return send(200, [{ word, phonetics: [{}, { text: `/${word}/` }], meanings: [{ definitions: [{ definition: `A definition of ${word}.` }] }] }]);
      }
      if (url.pathname === "/__tables") return send(200, state.tables);

      // ---- PostgREST ----
      const table = url.pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
      if (table && TABLES[table]) {
        const user = userFromAuth(req);
        if (!user) return send(401, { message: "JWT required" });
        const prefer = req.headers.prefer || "";
        const one = (req.headers.accept || "").includes("vnd.pgrst.object");
        const filters = filtersOf(url);
        const own = () => state.tables[table].filter((r) => r.user_id === user.id);
        const reply = (rows, status = 200) => {
          if (one) return rows.length === 1 ? send(200, rows[0]) : send(406, { message: "not one row" });
          if (!prefer.includes("return=representation") && req.method !== "GET" && req.method !== "HEAD") return send(201);
          return send(status, rows);
        };

        if (req.method === "GET" || req.method === "HEAD") {
          let rows = sortRows(own().filter((r) => matches(r, filters)), url.searchParams.get("order"));
          const limit = Number(url.searchParams.get("limit") || 0);
          if (limit) rows = rows.slice(0, limit);
          if (prefer.includes("count=exact")) headers["Content-Range"] = `0-${Math.max(rows.length - 1, 0)}/${rows.length}`;
          if (req.method === "HEAD") return send(200);
          return reply(rows);
        }
        if (req.method === "POST") {
          const now = new Date().toISOString();
          const keys = (url.searchParams.get("on_conflict") || "").split(",").filter(Boolean);
          const merge = prefer.includes("resolution=merge-duplicates");
          const saved = (Array.isArray(json) ? json : [json]).map((input) => {
            // RLS "with check": the row must belong to the caller.
            const values = { ...input, user_id: input.user_id ?? user.id };
            if (values.user_id !== user.id) return null;
            const existing = merge && keys.length ? own().find((r) => keys.every((k) => String(r[k]) === String(values[k]))) : null;
            const ignore = prefer.includes("resolution=ignore-duplicates");
            const duplicate = keys.length ? own().find((r) => keys.every((k) => String(r[k]) === String(values[k]))) : null;
            if (ignore && duplicate) return duplicate;
            if (existing) return Object.assign(existing, values, { updated_at: now });
            const row = { id: crypto.randomUUID(), due_at: table === "vocabulary" ? now : undefined, ...TABLES[table].defaults, ...values, created_at: now, updated_at: now };
            if (row.due_at === undefined) delete row.due_at;
            state.tables[table].push(row);
            return row;
          });
          if (saved.includes(null)) return send(403, { message: "new row violates row-level security policy" });
          return reply(saved, 201);
        }
        if (req.method === "PATCH") {
          const changed = own().filter((r) => matches(r, filters));
          changed.forEach((r) => Object.assign(r, json));
          return reply(changed);
        }
        if (req.method === "DELETE") {
          const gone = own().filter((r) => matches(r, filters));
          state.tables[table] = state.tables[table].filter((r) => !gone.includes(r));
          return prefer.includes("return=representation") ? send(200, gone) : send(204);
        }
        return send(405, {});
      }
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
