/** Day keys (YYYY-MM-DD) in the person's time zone, streaks and the daily goal. */
export const TZ_COOKIE = "ld-tz";
export const DEFAULT_TZ = "America/Sao_Paulo";
export const DEFAULT_GOAL = 3;
export const GOAL_OPTIONS = [1, 3, 5, 10] as const;

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function dayKey(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function addDays(day: string, delta: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export type DayCount = { day: string; count: number };

/**
 * Streak: days in a row that reached the goal, ending today, or yesterday
 * while today's goal is still open.
 */
export function computeProgress(days: string[], today: string, goal: number) {
  const counts = new Map<string, number>();
  for (const d of days) counts.set(d, (counts.get(d) ?? 0) + 1);
  const count = (d: string) => counts.get(d) ?? 0;

  let streak = 0;
  let cursor = count(today) >= goal ? today : addDays(today, -1);
  while (count(cursor) >= goal) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  const week: DayCount[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, count: count(day) };
  });
  return { today: count(today), goal, streak, week, activeDays: counts.size };
}

export const isGoal = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 20;
