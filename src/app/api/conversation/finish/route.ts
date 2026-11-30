import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { summarizeConversation } from "@/lib/ai/features";
import { jsonError, parseConversation, parseTopic, profileLevel, readJson, requireUser } from "@/lib/api";
import { LANG_COOKIE, parseLocale } from "@/lib/prefs";
import { logActivity } from "@/lib/progress-server";

/** Ends a conversation: the AI sums it up with corrections, and it is saved. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  if (!isAIConfigured()) return jsonError(503, "ai_unavailable");

  const body = await readJson(request);
  const topic = parseTopic(body?.topic);
  const messages = parseConversation(body?.messages);
  if (!topic || !messages || !messages.some((m) => m.role === "user")) return jsonError(400, "invalid_body");

  const level = await profileLevel(auth.supabase, auth.user.id);
  const locale = parseLocale((await cookies()).get(LANG_COOKIE)?.value);
  let summary;
  try {
    summary = await summarizeConversation(level, topic, messages, locale);
  } catch (error) {
    logAIFailure("conversation/finish", error);
    return jsonError(502, "ai_failed");
  }

  const { data, error } = await auth.supabase
    .from("conversations")
    .insert({ user_id: auth.user.id, topic, level, messages, summary })
    .select("id")
    .single();
  if (error) return jsonError(500, "save_failed");
  await logActivity(auth.supabase, auth.user.id, "conversation", data.id);
  return NextResponse.json(data, { status: 201 });
}
