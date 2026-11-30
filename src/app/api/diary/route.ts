import { NextResponse } from "next/server";
import { isIsoDate, jsonError, MAX_DIARY_LENGTH, readJson, requireUser } from "@/lib/api";
import { logActivity } from "@/lib/progress-server";

/** Saves the diary page of one day. */
export async function PUT(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;

  const body = await readJson<{ date?: unknown; content?: unknown }>(request);
  if (!body || !isIsoDate(body.date) || typeof body.content !== "string") return jsonError(400, "invalid_body");
  if (body.content.length > MAX_DIARY_LENGTH) return jsonError(413, "too_long");

  // A correction is only kept while the text it corrected is unchanged.
  const { data: previous } = await auth.supabase
    .from("diary_entries")
    .select("content")
    .eq("entry_date", body.date)
    .maybeSingle();
  const changed = previous?.content !== body.content;

  const { data, error } = await auth.supabase
    .from("diary_entries")
    .upsert(
      { user_id: auth.user.id, entry_date: body.date, content: body.content, ...(changed ? { feedback: null } : {}) },
      { onConflict: "user_id,entry_date" },
    )
    .select("id, entry_date, content, feedback, updated_at")
    .single();
  if (error) return jsonError(500, "save_failed");
  if (body.content.trim()) await logActivity(auth.supabase, auth.user.id, "diary", body.date);
  return NextResponse.json(data);
}
