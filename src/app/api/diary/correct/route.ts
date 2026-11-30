import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { correctDiary } from "@/lib/ai/features";
import { isIsoDate, jsonError, MAX_DIARY_LENGTH, readJson, requireUser } from "@/lib/api";
import { LANG_COOKIE, isLevel, parseLocale } from "@/lib/prefs";
import { logActivity } from "@/lib/progress-server";

/** Corrects a diary page with the AI and saves the page with the feedback. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  if (!isAIConfigured()) return jsonError(503, "ai_unavailable");

  const body = await readJson<{ date?: unknown; content?: unknown }>(request);
  if (!body || !isIsoDate(body.date) || typeof body.content !== "string" || !body.content.trim()) {
    return jsonError(400, "invalid_body");
  }
  if (body.content.length > MAX_DIARY_LENGTH) return jsonError(413, "too_long");

  const { data: profile } = await auth.supabase.from("profiles").select("level").eq("id", auth.user.id).maybeSingle();
  const locale = parseLocale((await cookies()).get(LANG_COOKIE)?.value);

  let feedback;
  try {
    feedback = await correctDiary(body.content, isLevel(profile?.level) ? profile.level : null, locale);
  } catch (error) {
    logAIFailure("diary/correct", error);
    return jsonError(502, "ai_failed");
  }

  const { error } = await auth.supabase
    .from("diary_entries")
    .upsert(
      { user_id: auth.user.id, entry_date: body.date, content: body.content, feedback },
      { onConflict: "user_id,entry_date" },
    );
  if (error) return jsonError(500, "save_failed");
  await logActivity(auth.supabase, auth.user.id, "diary", body.date);
  return NextResponse.json(feedback);
}
