import "server-only";
import { cookies } from "next/headers";
import type { createClient } from "./supabase/server";
import { DEFAULT_GOAL, DEFAULT_TZ, computeProgress, dayKey, addDays, isGoal, isTimeZone, TZ_COOKIE } from "./progress";

type Supabase = Awaited<ReturnType<typeof createClient>>;
export type ActivityKind = "diary" | "reading" | "listening" | "conversation" | "review" | "placement" | "describe";

/** Today's date in the person's time zone (from the browser cookie). */
export async function today() {
  const raw = (await cookies()).get(TZ_COOKIE)?.value;
  const tz = raw ? decodeURIComponent(raw) : undefined;
  return dayKey(new Date(), isTimeZone(tz) ? tz : DEFAULT_TZ);
}

/**
 * Notes that the person studied today. The same activity counts once a day.
 * Failures are ignored: progress must never break the study itself.
 */
export async function logActivity(supabase: Supabase, userId: string, kind: ActivityKind, ref: string) {
  try {
    await supabase
      .from("study_log")
      .upsert({ user_id: userId, day: await today(), kind, ref }, { onConflict: "user_id,day,kind,ref", ignoreDuplicates: true });
  } catch {
    // Progress is best effort.
  }
}

export async function dailyGoal(supabase: Supabase, userId: string) {
  const { data } = await supabase.from("profiles").select("daily_goal").eq("id", userId).maybeSingle();
  return isGoal(data?.daily_goal) ? data.daily_goal : DEFAULT_GOAL;
}

/** Streak, today's count and the last 7 days. */
export async function loadProgress(supabase: Supabase, userId: string) {
  const [day, goal] = await Promise.all([today(), dailyGoal(supabase, userId)]);
  const { data } = await supabase
    .from("study_log")
    .select("day")
    .gte("day", addDays(day, -120))
    .order("day", { ascending: false })
    .limit(2000);
  return computeProgress((data ?? []).map((r) => String(r.day)), day, goal);
}
