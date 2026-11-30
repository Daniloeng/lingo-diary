import { describe, expect, it } from "vitest";
import { PLACEMENT, PLACEMENT_QUESTIONS, placementLevel } from "@/content/placement";
import { addDays, computeProgress, dayKey, isGoal, isTimeZone } from "@/lib/progress";
import { schedule } from "@/lib/srs";

const NOW = new Date("2026-11-30T12:00:00Z");
const fresh = { interval_days: 0, ease: 2.5, reps: 0, lapses: 0 };
const days = (iso: string) => (Date.parse(iso) - NOW.getTime()) / 86_400_000;

describe("schedule", () => {
  it("brings a forgotten card back in 10 minutes and lowers its ease", () => {
    const r = schedule({ interval_days: 10, ease: 1.4, reps: 4, lapses: 1 }, "again", NOW);
    expect(r).toMatchObject({ interval_days: 0, ease: 1.3, reps: 0, lapses: 2 });
    expect(Date.parse(r.due_at) - NOW.getTime()).toBe(10 * 60_000);
    expect(r.last_reviewed_at).toBe(NOW.toISOString());
  });

  it("grows the interval: 1 day, 3 days, then times the ease", () => {
    const first = schedule(fresh, "good", NOW);
    expect(first).toMatchObject({ interval_days: 1, reps: 1, ease: 2.5 });
    expect(days(first.due_at)).toBe(1);
    const second = schedule(first, "good", NOW);
    expect(second.interval_days).toBe(3);
    expect(schedule(second, "good", NOW).interval_days).toBe(7.5);
  });

  it("hard is shorter and easy is longer", () => {
    expect(schedule(fresh, "hard", NOW)).toMatchObject({ interval_days: 1, ease: 2.35 });
    expect(schedule({ ...fresh, interval_days: 10, reps: 3 }, "hard", NOW).interval_days).toBe(12);
    expect(schedule({ ...fresh, ease: 1.35 }, "hard", NOW).ease).toBe(1.3);
    expect(schedule(fresh, "easy", NOW)).toMatchObject({ interval_days: 4, ease: 2.65 });
    expect(schedule({ ...fresh, interval_days: 10, reps: 3 }, "easy", NOW).interval_days).toBe(32.5);
  });

  it("never schedules more than a year ahead", () => {
    expect(schedule({ interval_days: 300, ease: 3, reps: 9, lapses: 0 }, "easy", NOW).interval_days).toBe(365);
  });

  it("uses the current time by default", () => {
    expect(Date.parse(schedule(fresh, "good").due_at)).toBeGreaterThan(Date.now());
  });
});

describe("progress", () => {
  it("knows valid time zones and goals", () => {
    expect(isTimeZone("America/Sao_Paulo")).toBe(true);
    expect(isTimeZone("Mars/Base")).toBe(false);
    expect(isTimeZone("")).toBe(false);
    expect(isTimeZone(3)).toBe(false);
    expect([isGoal(3), isGoal(0), isGoal(21), isGoal(2.5), isGoal("3")]).toEqual([true, false, false, false, false]);
  });

  it("counts days in the person's time zone", () => {
    const lateEvening = new Date("2026-12-01T01:30:00Z");
    expect(dayKey(lateEvening, "America/Sao_Paulo")).toBe("2026-11-30");
    expect(dayKey(lateEvening, "UTC")).toBe("2026-12-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("counts the streak up to today, or yesterday while today is open", () => {
    const log = ["2026-11-30", "2026-11-30", "2026-11-29", "2026-11-29", "2026-11-28", "2026-11-28", "2026-11-26", "2026-11-26"];
    const p = computeProgress(log, "2026-11-30", 2);
    expect(p).toMatchObject({ today: 2, goal: 2, streak: 3, activeDays: 4 });
    expect(p.week.map((d) => d.count)).toEqual([0, 0, 2, 0, 2, 2, 2]);
    expect(p.week.at(-1)!.day).toBe("2026-11-30");

    expect(computeProgress(log.slice(2), "2026-11-30", 2).streak).toBe(2);
    expect(computeProgress(log, "2026-11-30", 3).streak).toBe(0);
    expect(computeProgress([], "2026-11-30", 1)).toMatchObject({ today: 0, streak: 0, activeDays: 0 });
  });
});

describe("placement", () => {
  const all = (pick: (q: (typeof PLACEMENT_QUESTIONS)[number]) => number | null) => PLACEMENT_QUESTIONS.map(pick);

  it("has three questions per level with valid answers", () => {
    expect(PLACEMENT.map((b) => b.level)).toEqual(["A1", "A2", "B1", "B2", "C1", "C2"]);
    for (const q of PLACEMENT_QUESTIONS) expect(q.options[q.answer]).toBeDefined();
  });

  it("gives the highest level passed in a row", () => {
    expect(placementLevel(all((q) => q.answer))).toBe("C2");
    expect(placementLevel(all(() => null))).toBe("A1");
    expect(placementLevel(all((q) => (["A1", "A2", "B1"].includes(q.level) ? q.answer : null)))).toBe("B1");
    // Two of three is enough; a failed level stops the climb even if later ones are right.
    const twoOfThree = PLACEMENT_QUESTIONS.map((q, i) => (i % 3 === 2 ? null : q.answer));
    expect(placementLevel(twoOfThree)).toBe("C2");
    expect(placementLevel(all((q) => (q.level === "A2" ? null : q.answer)))).toBe("A1");
  });
});
