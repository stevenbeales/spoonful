import { describe, expect, it } from "vitest";
import "../helpers/mocks";
import { fakeSupabase } from "../helpers/fake-supabase";
import { encryptJSON } from "@/lib/crypto";
import { appointmentText, loadInsights } from "@/lib/insights";

const today = new Date(2026, 11, 13);
const enc = (tracker: string, key: string, data: object) => ({ period_key: key, data_enc: encryptJSON(data, `u1:${tracker}:${key}`), updated_at: "" });

function sbWith(checkins: [string, object][], flares: [string, object][] = [], rating?: object) {
  return fakeSupabase({
    tracker_entries: (q) => {
      const tracker = q.calls.find((c) => c.method === "eq" && c.args[0] === "tracker")?.args[1];
      if (tracker === "checkin") return { data: checkins.map(([k, d]) => enc("checkin", k, d)) };
      if (tracker === "flare") return { data: flares.map(([k, d]) => enc("flare", k, d)) };
      if (tracker === "rating") return { data: rating ? enc("rating", "main", rating) : null };
      return { data: [] };
    },
  });
}

describe("insights", () => {
  it("compares this week with last week", async () => {
    const rows: [string, object][] = [];
    for (let d = 1; d <= 13; d++) rows.push([`2026-12-${String(d).padStart(2, "0")}`, { pain: d >= 7 ? 4 : 6, spoons: d >= 7 ? 7 : 5, sleep: 7 }]);
    const i = await loadInsights(sbWith(rows) as never, "u1", today);
    expect(i.series).toHaveLength(30);
    expect(i.series.at(-1)!.key).toBe("2026-12-13");
    expect(i.pain).toEqual([4, 6]);
    expect(i.spoons).toEqual([7, 5]);
  });

  it("ranks flare triggers and finds the peak pain", async () => {
    const i = await loadInsights(sbWith([], [
      ["2026-12-03", { pain: [{ rating: 5 }, { rating: 8 }], trig: ["Stress", "Weather change"] }],
      ["2026-12-10", { pain: [{ rating: 6 }], trig: ["Stress"] }],
      ["2026-12-11", { pain: [], trig: ["Noise"] }],
    ], { cur: 40 }) as never, "u1", today);
    expect(i.triggers).toEqual([["Stress", 2], ["Weather change", 1], ["Noise", 1]]);
    expect(i.flares.map((f) => [f.key, f.peak])).toEqual([["2026-12-10", 6], ["2026-12-03", 8]]);
    expect(i.rating).toBe(40);
  });

  it("skips entries that can't be decrypted instead of failing", async () => {
    const sb = fakeSupabase({ tracker_entries: { data: [{ period_key: "2026-12-12", data_enc: "v1.bad.bad.bad", updated_at: "" }] } });
    const i = await loadInsights(sb as never, "u1", today);
    expect(i.series.every((s) => Object.keys(s.c).length === 0)).toBe(true);
  });

  it("writes a 14-day appointment summary", async () => {
    const i = await loadInsights(sbWith(
      [["2026-12-12", { spoons: 4, pain: 6, fatigue: 7, fog: 3, sleep: 6.5, note: "bad night" }], ["2026-12-13", { spoons: 6, pain: 4 }]],
      [["2026-12-10", { pain: [{ rating: 7 }], dh: 3, dm: 0, trig: ["Stress"], notes: "work deadline" }], ["2026-11-01", { pain: [{ rating: 9 }] }]],
      { cur: 35 },
    ) as never, "u1", today);
    const t = appointmentText(i, today);
    expect(t).toContain("November 30 to December 13, 2026");
    expect(t).toContain("Average spoons: 5 / 12");
    expect(t).toContain("Average pain: 5 / 10");
    expect(t).toContain("Days logged: 2 of 14");
    expect(t).toContain("CFS/FM rating: 35");
    expect(t).toContain("Thu, Dec 10: peak pain 7, 3h 0m; triggers: Stress; notes: work deadline");
    expect(t).not.toContain("Nov 1"); // outside the 14 days
    expect(t).toContain("Sat, Dec 12: spoons 4, pain 6, fatigue 7, fog 3, sleep 6.5h — bad night");
  });

  it("adds recent PHQ-9 results, most recent first, with question 9", async () => {
    const sb = fakeSupabase({
      tracker_entries: (q) => {
        const tracker = q.calls.find((c) => c.method === "eq" && c.args[0] === "tracker")?.args[1];
        if (tracker !== "phq") return { data: tracker === "rating" ? null : [] };
        return { data: [
          enc("phq", "2026-11-20", { q: [2, 2, 2, 2, 2, 2, 2, 2, 0] }),
          enc("phq", "2026-12-04", { q: [1, 1, 1, 2, 1, 1, 2, 1, 1], diff: "Somewhat difficult" }),
          enc("phq", "2026-12-10", { q: [1, 1] }), // incomplete: left out of the summary
        ] };
      },
    });
    const i = await loadInsights(sb as never, "u1", today);
    expect(i.phq.map((p) => p.key)).toEqual(["2026-12-10", "2026-12-04", "2026-11-20"]);
    const t = appointmentText(i, today);
    expect(t).toContain("PHQ-9 depression screener (most recent first):");
    expect(t).toContain("Fri, Dec 4: 11 / 27, moderate; difficulty: somewhat difficult; question 9 (thoughts of being better off dead or of self-harm): several days");
    expect(t).toContain("Fri, Nov 20: 16 / 27, moderately severe; question 9 (thoughts of being better off dead or of self-harm): not at all");
    expect(t).not.toContain("Dec 10: 2");
  });

  it("adds recent FPQ scores to the summary", async () => {
    const sb = fakeSupabase({
      tracker_entries: (q) => {
        const tracker = q.calls.find((c) => c.method === "eq" && c.args[0] === "tracker")?.args[1];
        if (tracker !== "fpq") return { data: tracker === "rating" ? null : [] };
        return { data: [
          enc("fpq", "2026-11-15", { s: Array(22).fill(3), work: "No" }),
          enc("fpq", "2026-12-12", { s: Array(22).fill(2), work: "Yes", w: [4, 4, 4, 4, 4] }),
        ] };
      },
    });
    const i = await loadInsights(sb as never, "u1", today);
    const t = appointmentText(i, today);
    expect(t).toContain("Fibromyalgia Participation Questionnaire (FPQ, 0–100, 100 = no restriction; most recent first):");
    expect(t).toContain("Sat, Dec 12: social life 75, daily life 75, work 25");
    expect(t).toContain("Sun, Nov 15: social life 50, daily life 50, work not applicable");
  });

  it("says when there were no flares", async () => {
    const i = await loadInsights(sbWith([]) as never, "u1", today);
    expect(appointmentText(i, today)).toContain("- None logged");
  });
});
