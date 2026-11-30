import { NextResponse } from "next/server";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { logActivity } from "@/lib/progress-server";
import { GRADES, schedule, type Grade } from "@/lib/srs";

/** Records how well the person remembered a card and schedules the next review. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError(404, "not_found");

  const body = await readJson(request);
  const grade = GRADES.find((g) => g === body?.grade) as Grade | undefined;
  if (!grade) return jsonError(400, "invalid_grade");

  const { data: card } = await auth.supabase
    .from("vocabulary")
    .select("id, interval_days, ease, reps, lapses")
    .eq("id", id)
    .maybeSingle();
  if (!card) return jsonError(404, "not_found");

  const next = schedule(
    { interval_days: Number(card.interval_days) || 0, ease: Number(card.ease) || 2.5, reps: card.reps ?? 0, lapses: card.lapses ?? 0 },
    grade,
  );
  const { error } = await auth.supabase.from("vocabulary").update(next).eq("id", id);
  if (error) return jsonError(500, "save_failed");
  await logActivity(auth.supabase, auth.user.id, "review", id);
  return NextResponse.json(next);
}
