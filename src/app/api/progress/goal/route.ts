import { NextResponse } from "next/server";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { isGoal } from "@/lib/progress";

/** Saves the daily goal (activities per day). */
export async function PUT(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  if (!isGoal(body?.goal)) return jsonError(400, "invalid_goal");
  const { error } = await auth.supabase.from("profiles").update({ daily_goal: body.goal }).eq("id", auth.user.id);
  if (error) return jsonError(500, "save_failed");
  return NextResponse.json({ goal: body.goal });
}
