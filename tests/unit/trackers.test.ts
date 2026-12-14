import { describe, expect, it } from "vitest";
import { avg, f1, FPQ_ITEMS, fpqScore, GROUPS, PHQ9_ITEMS, phq9Score, isTracker, periodKey, periodLabel, shiftPeriod, TRACKERS, validKey, weekDates } from "@/lib/trackers/defs";
import { parseYmd, ymd } from "@/lib/dates";

describe("tracker definitions", () => {
  it("has all 16 trackers, each listed once in the hub", () => {
    expect(Object.keys(TRACKERS)).toHaveLength(16);
    const listed = GROUPS.flatMap(([, ids]) => ids);
    expect(new Set(listed).size).toBe(16);
    expect(listed.every(isTracker)).toBe(true);
    expect(isTracker("nope")).toBe(false);
  });

  it("gives each tracker a fresh initial record", () => {
    for (const t of Object.values(TRACKERS)) {
      const a = t.init(), b = t.init();
      expect(a).toEqual(b);
      expect(a).not.toBe(b);
    }
  });

  it("keeps the free trackers free", () => {
    expect(TRACKERS.checkin.plus).toBeFalsy();
    expect(TRACKERS.flare.plus).toBeFalsy();
    expect(TRACKERS.rating.plus).toBeFalsy();
    expect(TRACKERS.phq.plus).toBeFalsy();
    expect(TRACKERS.envelope.plus).toBe(true);
  });

  it("titles multi-entry trackers", () => {
    expect(TRACKERS.targets.title!({ what: "Walk" })).toBe("Walk");
    expect(TRACKERS.targets.title!({})).toBe("Untitled target");
    expect(TRACKERS.special.title!({ event: "Dinner" })).toBe("Dinner");
  });
});

describe("periods", () => {
  const sun = parseYmd("2026-12-13");
  it("computes keys", () => {
    expect(periodKey("day", sun)).toBe("2026-12-13");
    expect(periodKey("week", sun)).toBe("2026-12-07");
    expect(periodKey("month", sun)).toBe("2026-12-01");
    expect(periodKey("single", sun)).toBe("main");
  });

  it("validates keys", () => {
    expect(validKey(TRACKERS.checkin, "2026-12-13")).toBe(true);
    expect(validKey(TRACKERS.checkin, "2026-13-45")).toBe(false);
    expect(validKey(TRACKERS.checkin, "../etc")).toBe(false);
    expect(validKey(TRACKERS.activity, "2026-12-07")).toBe(true);
    expect(validKey(TRACKERS.activity, "2026-12-09")).toBe(false);
    expect(validKey(TRACKERS.mood, "2026-12-01")).toBe(true);
    expect(validKey(TRACKERS.mood, "2026-12-02")).toBe(false);
    expect(validKey(TRACKERS.rating, "main")).toBe(true);
    expect(validKey(TRACKERS.rating, "other")).toBe(false);
    expect(validKey(TRACKERS.targets, "abc123xy")).toBe(true);
    expect(validKey(TRACKERS.targets, "main")).toBe(false);
    expect(validKey(TRACKERS.targets, "ABC!")).toBe(false);
  });

  it("moves between periods", () => {
    expect(shiftPeriod("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftPeriod("week", "2026-12-07", -1)).toBe("2026-11-30");
    expect(shiftPeriod("month", "2026-01-01", -1)).toBe("2025-12-01");
  });

  it("labels periods", () => {
    expect(periodLabel("day", "2026-12-13")).toBe("Sunday, December 13");
    expect(periodLabel("week", "2026-12-07")).toBe("Dec 7 – Dec 13");
    expect(periodLabel("month", "2026-12-01")).toBe("December 2026");
  });

  it("lists the seven dates of a week", () => {
    expect(weekDates("2026-12-28").map(ymd)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});

describe("averages", () => {
  it("ignores blanks and non-numbers", () => {
    expect(avg([2, "", null, undefined, "4", "x"])).toBe(3);
    expect(avg([])).toBeNull();
    expect(f1(4.26)).toBe("4.3");
    expect(f1(null)).toBe("–");
  });
});

describe("summary cards", () => {
  const stats = (id: keyof typeof TRACKERS, rec: object, key: string) => Object.fromEntries(TRACKERS[id].card!(rec, key).stats);

  it("check-in", () => {
    const c = TRACKERS.checkin.card!({ spoons: 6, pain: 4, fatigue: "", sleep: 7.5 }, "2026-12-13");
    expect(c.title).toBe("Daily check-in · Dec 13");
    expect(Object.fromEntries(c.stats)).toEqual({ Spoons: "6", Pain: "4", Fatigue: "–", Fog: "–", Sleep: "7.5 h" });
  });

  it("flare diary: peak pain, duration, triggers", () => {
    expect(stats("flare", { pain: [{ rating: 3 }, { rating: "8" }, {}], dh: 2, dm: 15, trig: ["Stress", "Noise"] }, "2026-12-10"))
      .toEqual({ "Peak pain": "8", Duration: "2h 15m", Triggers: "Stress, Noise" });
    expect(stats("flare", { pain: [], trig: [] }, "2026-12-10")).toEqual({ "Peak pain": "–", Duration: "–", Triggers: "–" });
  });

  it("food: water and calories", () => {
    expect(stats("food", { water: 6, food: [{ cal: 300 }, { cal: "450" }, {}] }, "2026-12-13")).toEqual({ Water: "6 cups", Calories: "750" });
  });

  it("activity: weekly averages", () => {
    expect(stats("activity", { d: [{ sleep: 6, pain: 4, rate: 40 }, { sleep: 8, pain: 6, rate: 50 }, {}] }, "2026-12-07"))
      .toEqual({ "Avg sleep": "7 h", "Avg pain": "5", "Avg rating": "45" });
  });

  it("envelope: averages over every slot", () => {
    expect(stats("envelope", { d: [[{ e: 4, a: 6, s: 5 }, { e: 6, a: 4, s: 7 }, {}]] }, "2026-12-07"))
      .toEqual({ Energy: "5", Activity: "5", Symptoms: "6" });
  });

  it("symptoms: top three by average, custom names included", () => {
    const v = [];
    v[0] = [8, 8]; v[1] = [9, 9]; v[2] = [1]; v[12] = [10];
    expect(TRACKERS.symptoms.card!({ v, custom: ["Restless legs"] }, "2026-12-07").stats)
      .toEqual([["Restless legs", "10"], ["Pain", "9"], ["Fatigue", "8"]]);
    expect(TRACKERS.symptoms.card!({ v: [] }, "2026-12-07").stats).toEqual([["Logged", "No ratings yet"]]);
  });

  it("mood: marked days and sleep", () => {
    expect(stats("mood", { m: { 1: [2], 2: [], 3: [-1, 1] }, d: { 1: { sl: 6 }, 2: { sl: 8 } } }, "2026-12-01"))
      .toEqual({ "Days marked": "2", "Avg sleep": "7 h" });
  });

  it("rating and targets", () => {
    expect(stats("rating", { cur: 40, hist: { a: 30, b: 40 } }, "main")).toEqual({ Current: "40", Entries: "2" });
    expect(TRACKERS.targets.card!({ what: "Walk", much: "10 min", conf: 7 }, "abc123xy").title).toBe("Target: Walk");
  });
});

describe("PHQ-9", () => {
  const all = (v: number) => ({ q: Array(9).fill(v) });
  const withTotal = (total: number) => { const q = Array(9).fill(0); for (let i = 0; total > 0; i++, total -= Math.min(3, total)) q[i] = Math.min(3, total); return { q }; };

  it("has nine items, question 9 about self-harm", () => {
    expect(PHQ9_ITEMS).toHaveLength(9);
    expect(PHQ9_ITEMS[8]).toMatch(/better off dead or of hurting yourself/);
  });

  it.each([[0, "Minimal"], [4, "Minimal"], [5, "Mild"], [9, "Mild"], [10, "Moderate"], [14, "Moderate"], [15, "Moderately severe"], [19, "Moderately severe"], [20, "Severe"], [27, "Severe"]])(
    "a total of %i is %s", (total, band) => {
      const r = phq9Score(withTotal(total as number));
      expect(r.score).toBe(total);
      expect(r.severity).toBe(band);
    });

  it("gives no severity until every question is answered", () => {
    const r = phq9Score({ q: [3, 3, 3, 3, 3, 3, 3, 3] });
    expect(r).toMatchObject({ score: 24, answered: 8, complete: false, severity: null, item9: null });
  });

  it("ignores blanks and out-of-range values", () => {
    expect(phq9Score({ q: [1, "", null, 7, -1, 2.5, "3", 2, 1] })).toMatchObject({ score: 4, answered: 3 });
    expect(phq9Score(null).answered).toBe(0);
    expect(phq9Score({ q: "nope" } as never).score).toBe(0);
  });

  it("reports question 9 separately", () => {
    expect(phq9Score({ q: [0, 0, 0, 0, 0, 0, 0, 0, 1] }).item9).toBe(1);
    expect(phq9Score(all(0)).item9).toBe(0);
  });

  it("is never shareable as a post card", () => {
    expect(TRACKERS.phq.card).toBeUndefined();
  });
});

describe("FPQ", () => {
  const filled = (v: number) => ({ s: Array(22).fill(v) });
  it("splits the 22 questions into 11 social-life and 11 daily-life items, as published", () => {
    expect(FPQ_ITEMS.filter(([, k]) => k === "S")).toHaveLength(11);
    expect(FPQ_ITEMS.filter(([, k]) => k === "D")).toHaveLength(11);
    expect(FPQ_ITEMS[2]).toEqual(["Attending birthday celebrations with many guests?", "S"]);
    expect(FPQ_ITEMS[21]).toEqual(["Going to the bank (e.g., withdrawing money, making transfers)?", "D"]);
  });
  it("scores 100 for no difficulty and 0 for impossible", () => {
    expect(fpqScore(filled(1))).toMatchObject({ social: { score: 100 }, daily: { score: 100 }, work: null });
    expect(fpqScore(filled(5))).toMatchObject({ social: { score: 0 }, daily: { score: 0 } });
    expect(fpqScore(filled(3)).social.score).toBe(50);
  });
  it("scores each scale only from its own items", () => {
    const s = FPQ_ITEMS.map(([, k]) => (k === "S" ? 5 : 1));
    expect(fpqScore({ s })).toMatchObject({ social: { score: 0 }, daily: { score: 100 } });
  });
  it("waits for every item in a scale before scoring it", () => {
    const s = Array(22).fill(2); s[0] = ""; // item 1 is a daily-life item
    expect(fpqScore({ s })).toMatchObject({ social: { score: 75, answered: 11 }, daily: { score: null, answered: 10, of: 11 } });
  });
  it("adds the work scale only for people who work or study", () => {
    expect(fpqScore({ ...filled(1), work: "No", w: [5, 5, 5, 5, 5] }).work).toBeNull();
    expect(fpqScore({ ...filled(1), work: "Yes", w: [2, 2, 2, 2, 2] }).work).toEqual({ score: 75, answered: 5, of: 5 });
    expect(fpqScore({ ...filled(1), work: "Yes", w: [2] }).work).toMatchObject({ score: null, answered: 1 });
  });
  it("ignores values outside 1–5", () => {
    const s = Array(22).fill(1); s[2] = 0; s[3] = 6;
    expect(fpqScore({ s }).social.answered).toBe(9);
  });
  it("shares a card with the scale scores", () => {
    expect(TRACKERS.fpq.card!({ ...filled(1), work: "Yes", w: [3, 3, 3, 3, 3] }, "2026-12-13").stats)
      .toEqual([["Social life", "100 / 100"], ["Daily life", "100 / 100"], ["Work", "50 / 100"]]);
  });
});
