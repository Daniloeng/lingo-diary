/** Spaced repetition, a simplified SM-2: how long until a card is shown again. */
export type Grade = "again" | "hard" | "good" | "easy";
export const GRADES: Grade[] = ["again", "hard", "good", "easy"];

export type CardState = { interval_days: number; ease: number; reps: number; lapses: number };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MIN_EASE = 1.3;

export function schedule(card: CardState, grade: Grade, now = new Date()) {
  const { reps, lapses } = card;
  let { interval_days: interval, ease } = card;

  if (grade === "again") {
    return {
      interval_days: 0,
      ease: Math.max(MIN_EASE, ease - 0.2),
      reps: 0,
      lapses: lapses + 1,
      due_at: new Date(now.getTime() + 10 * MINUTE).toISOString(),
      last_reviewed_at: now.toISOString(),
    };
  }

  if (grade === "hard") {
    interval = reps === 0 ? 1 : Math.max(1, interval * 1.2);
    ease = Math.max(MIN_EASE, ease - 0.15);
  } else {
    interval = reps === 0 ? 1 : reps === 1 ? 3 : interval * ease;
    if (grade === "easy") {
      interval = Math.max(interval * 1.3, reps === 0 ? 4 : interval);
      ease += 0.15;
    }
  }
  interval = Math.min(365, Math.round(interval * 10) / 10);
  return {
    interval_days: interval,
    ease: Math.round(ease * 100) / 100,
    reps: reps + 1,
    lapses,
    due_at: new Date(now.getTime() + interval * DAY).toISOString(),
    last_reviewed_at: now.toISOString(),
  };
}
