import { NextResponse } from "next/server";
import { jsonError, readJson, requireUser } from "@/lib/api";

const FIELDS = "id, term, translation, meaning, ipa, example, source, created_at";
const SOURCES = ["diary", "reading", "manual"];

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { data, error } = await auth.supabase.from("vocabulary").select(FIELDS).order("created_at", { ascending: false });
  if (error) return jsonError(500, "load_failed");
  return NextResponse.json(data);
}

/** Saves a word. Saving the same word again updates it. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;

  const body = await readJson(request);
  const term = text(body?.term, 80)?.toLowerCase();
  if (!body || !term) return jsonError(400, "invalid_body");
  const source = typeof body.source === "string" && SOURCES.includes(body.source) ? body.source : "manual";

  const { data, error } = await auth.supabase
    .from("vocabulary")
    .upsert(
      {
        user_id: auth.user.id,
        term,
        translation: text(body.translation, 200),
        meaning: text(body.meaning, 400),
        ipa: text(body.ipa, 80),
        example: text(body.example, 400),
        source,
      },
      { onConflict: "user_id,term" },
    )
    .select(FIELDS)
    .single();
  if (error) return jsonError(500, "save_failed");
  return NextResponse.json(data, { status: 201 });
}
