import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { findScene, TASKS, type DescribeScene } from "@/content/describe";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { evaluateDescription } from "@/lib/ai/features";
import { jsonError, profileLevel, readJson, requireUser } from "@/lib/api";
import { isLevel, LANG_COOKIE, parseLocale } from "@/lib/prefs";
import { logActivity } from "@/lib/progress-server";

const MAX_ANSWER = 3000;

/** The picture itself, so a model that can see checks it too. Text-only still works without it. */
async function loadImage(scene: DescribeScene) {
  try {
    const file = await readFile(path.join(process.cwd(), "public", scene.image));
    return { mimeType: "image/jpeg", data: file.toString("base64") };
  } catch {
    return undefined;
  }
}

/** Checks a description of a picture with the AI and saves the attempt. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;

  const body = await readJson(request);
  const scene = typeof body?.sceneId === "string" ? findScene(body.sceneId) : null;
  const answer = typeof body?.answer === "string" ? body.answer.trim() : "";
  if (!scene) return jsonError(400, "invalid_item");
  if (!answer) return jsonError(400, "empty_answer");
  if (answer.length > MAX_ANSWER) return jsonError(413, "too_long");
  if (!isAIConfigured()) return jsonError(503, "ai_unavailable");

  const level = isLevel(body?.level) ? body.level : await profileLevel(auth.supabase, auth.user.id);
  const locale = parseLocale((await cookies()).get(LANG_COOKIE)?.value);
  try {
    const feedback = await evaluateDescription(
      { details: scene.details, task: TASKS[level].en },
      answer,
      level,
      locale,
      await loadImage(scene),
    );
    await auth.supabase
      .from("describe_attempts")
      .insert({ user_id: auth.user.id, scene_id: scene.id, level, answer, score: feedback.score, feedback });
    await logActivity(auth.supabase, auth.user.id, "describe", scene.id);
    return NextResponse.json(feedback);
  } catch (error) {
    logAIFailure("describe/check", error);
    return jsonError(502, "ai_failed");
  }
}
