import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { findListeningItem } from "@/content/listening";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { evaluateComprehension } from "@/lib/ai/features";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { checkDictation } from "@/lib/listening";
import { LANG_COOKIE, parseLocale } from "@/lib/prefs";
import { logActivity } from "@/lib/progress-server";

const MAX_ANSWER = 2000;

/**
 * Checks a listening answer and saves the attempt.
 * Dictation is compared word by word; comprehension is judged by the AI when there is one.
 */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;

  const body = await readJson(request);
  const item = typeof body?.itemId === "string" ? findListeningItem(body.itemId) : null;
  const answer = typeof body?.answer === "string" ? body.answer.trim() : "";
  if (!item) return jsonError(400, "invalid_item");
  if (!answer) return jsonError(400, "empty_answer");
  if (answer.length > MAX_ANSWER) return jsonError(413, "too_long");

  let result: Record<string, unknown>;
  let score: number | null;
  if (item.mode === "dictation") {
    const dictation = checkDictation(item.text, answer);
    result = { dictation };
    score = dictation.score;
  } else if (isAIConfigured()) {
    const locale = parseLocale((await cookies()).get(LANG_COOKIE)?.value);
    try {
      const feedback = await evaluateComprehension(item.text, answer, item.level, locale);
      result = { feedback };
      score = feedback.score;
    } catch (error) {
      logAIFailure("listening/check", error);
      result = { feedback: null, error: "ai_failed" };
      score = null;
    }
  } else {
    result = { feedback: null, error: "ai_unavailable" };
    score = null;
  }

  await auth.supabase
    .from("listening_attempts")
    .insert({ user_id: auth.user.id, item_id: item.id, level: item.level, mode: item.mode, answer, score });

  await logActivity(auth.supabase, auth.user.id, "listening", item.id);
  return NextResponse.json({ ...result, transcript: item.text, score });
}
