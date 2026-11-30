import { NextResponse } from "next/server";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { generateReading } from "@/lib/ai/features";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { isLevel } from "@/lib/prefs";

const KINDS = ["text", "article", "book"] as const;

/** Writes a new text with the AI for this user and saves it. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  if (!isAIConfigured()) return jsonError(503, "ai_unavailable");

  const body = await readJson(request);
  const kind = KINDS.find((k) => k === body?.kind);
  if (!body || !isLevel(body.level) || !kind) return jsonError(400, "invalid_body");
  const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 80) : "";

  let reading;
  try {
    reading = await generateReading(body.level, kind, topic);
  } catch (error) {
    logAIFailure("readings/generate", error);
    return jsonError(502, "ai_failed");
  }

  const { data, error } = await auth.supabase
    .from("readings")
    .insert({ user_id: auth.user.id, level: body.level, kind, topic: topic || null, ...reading })
    .select("id")
    .single();
  if (error) return jsonError(500, "save_failed");
  return NextResponse.json(data, { status: 201 });
}
