import { NextResponse } from "next/server";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { conversationReply } from "@/lib/ai/features";
import { jsonError, parseConversation, parseTopic, profileLevel, readJson, requireUser } from "@/lib/api";

/** The AI's next line in a conversation (or the first one, for an empty conversation). */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  if (!isAIConfigured()) return jsonError(503, "ai_unavailable");

  const body = await readJson(request);
  const topic = parseTopic(body?.topic);
  const messages = parseConversation(body?.messages);
  if (!topic || !messages) return jsonError(400, "invalid_body");
  if (messages.length && messages.at(-1)!.role !== "user") return jsonError(400, "invalid_body");

  const level = await profileLevel(auth.supabase, auth.user.id);
  try {
    return NextResponse.json({ reply: await conversationReply(level, topic, messages) });
  } catch (error) {
    logAIFailure("conversation/reply", error);
    return jsonError(502, "ai_failed");
  }
}
