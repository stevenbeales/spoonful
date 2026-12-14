import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, fmt, parseYmd, ymd } from "@/lib/dates";
import { avg, f1, fpqScore, PHQ9_OPTIONS, phq9Score, type Rec } from "@/lib/trackers/defs";
import { getEntry, listEntries } from "@/lib/trackers/store";

const n = (x: unknown) => (x === "" || x == null || isNaN(Number(x)) ? null : Number(x));

export async function loadInsights(sb: SupabaseClient, uid: string, today: Date, days = 30) {
  const start = addDays(today, -(days - 1));
  const [checkins, flares, rating, phq, fpq] = await Promise.all([
    listEntries(sb, uid, "checkin", ymd(start)),
    listEntries(sb, uid, "flare", ymd(addDays(today, -90))),
    getEntry(sb, uid, "rating", "main"),
    listEntries(sb, uid, "phq", ymd(addDays(today, -90))),
    listEntries(sb, uid, "fpq", ymd(addDays(today, -180))),
  ]);
  const byDay = new Map(checkins.map((c) => [c.key, c.data]));
  const series = Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i);
    return { key: ymd(d), label: fmt(d), c: (byDay.get(ymd(d)) ?? {}) as Rec };
  });
  const lastW = series.slice(-7).map((s) => s.c), prevW = series.slice(-14, -7).map((s) => s.c);
  const pair = (f: string) => [avg(lastW.map((x) => x[f])), avg(prevW.map((x) => x[f]))] as const;
  const trig: Record<string, number> = {};
  for (const f of flares) for (const t of (f.data.trig ?? []) as string[]) trig[t] = (trig[t] ?? 0) + 1;
  const recentFlares = flares
    .filter((f) => (f.data.pain ?? []).some((p: Rec) => n(p.rating) != null))
    .map((f) => ({ key: f.key, peak: Math.max(...(f.data.pain as Rec[]).map((p) => n(p.rating) ?? 0)), data: f.data }))
    .reverse();
  return {
    phq: phq.map((p) => ({ key: p.key, diff: (p.data.diff as string | undefined) || null, ...phq9Score(p.data) }))
      .filter((p) => p.answered > 0).reverse(),
    fpq: fpq.map((p) => ({ key: p.key, ...fpqScore(p.data) })).filter((p) => p.social.score != null || p.daily.score != null).reverse(),
    series, flares: recentFlares, rating: (rating?.cur as number | undefined) ?? null,
    triggers: Object.entries(trig).sort((a, b) => b[1] - a[1]),
    spoons: pair("spoons"), pain: pair("pain"), fatigue: pair("fatigue"), fog: pair("fog"), sleep: pair("sleep"),
  };
}

export function appointmentText(i: Awaited<ReturnType<typeof loadInsights>>, today: Date) {
  const s = i.series.slice(-14), c = s.map((x) => x.c);
  const from = parseYmd(s[0].key);
  const L = [
    `Spoonful appointment summary — ${fmt(from, { month: "long", day: "numeric" })} to ${fmt(today, { month: "long", day: "numeric", year: "numeric" })}`,
    "",
    `Average spoons: ${f1(avg(c.map((x) => x.spoons)))} / 12`,
    `Average pain: ${f1(avg(c.map((x) => x.pain)))} / 10`,
    `Average fatigue: ${f1(avg(c.map((x) => x.fatigue)))} / 10`,
    `Average brain fog: ${f1(avg(c.map((x) => x.fog)))} / 10`,
    `Average sleep: ${f1(avg(c.map((x) => x.sleep)))} hours`,
    `Days logged: ${c.filter((x) => Object.keys(x).length).length} of 14`,
    `CFS/FM rating: ${i.rating ?? "not set"}`,
    "",
    "Flares:",
  ];
  const fl = i.flares.filter((f) => parseYmd(f.key) >= from).reverse();
  for (const f of fl) {
    const d = f.data;
    L.push(`- ${fmt(parseYmd(f.key), { weekday: "short", month: "short", day: "numeric" })}: peak pain ${f.peak}${d.dh ? `, ${d.dh}h ${d.dm || 0}m` : ""}${(d.trig ?? []).length ? `; triggers: ${d.trig.join(", ")}` : ""}${d.notes ? `; notes: ${d.notes}` : ""}`);
  }
  if (!fl.length) L.push("- None logged");
  const screens = i.phq.filter((p) => p.complete).slice(0, 3);
  if (screens.length) {
    L.push("", "PHQ-9 depression screener (most recent first):");
    for (const p of screens) {
      const q9 = PHQ9_OPTIONS.find(([v]) => v === p.item9)?.[1] ?? "not answered";
      L.push(`- ${fmt(parseYmd(p.key), { weekday: "short", month: "short", day: "numeric" })}: ${p.score} / 27, ${p.severity!.toLowerCase()}${p.diff ? `; difficulty: ${p.diff.toLowerCase()}` : ""}; question 9 (thoughts of being better off dead or of self-harm): ${q9.toLowerCase()}`);
    }
  }
  const fp = i.fpq.slice(0, 3);
  if (fp.length) {
    L.push("", "Fibromyalgia Participation Questionnaire (FPQ, 0–100, 100 = no restriction; most recent first):");
    const v = (x: { score: number | null } | null) => (x?.score == null ? "incomplete" : String(x.score));
    for (const p of fp) L.push(`- ${fmt(parseYmd(p.key), { weekday: "short", month: "short", day: "numeric" })}: social life ${v(p.social)}, daily life ${v(p.daily)}${p.work ? `, work ${v(p.work)}` : p.working ? "" : ", work not applicable"}`);
  }
  L.push("", "Daily log:");
  for (const { key, c: x } of s) {
    if (!Object.keys(x).length) continue;
    L.push(`- ${fmt(parseYmd(key), { weekday: "short", month: "short", day: "numeric" })}: spoons ${x.spoons ?? "–"}, pain ${x.pain ?? "–"}, fatigue ${x.fatigue ?? "–"}, fog ${x.fog ?? "–"}, sleep ${x.sleep ?? "–"}h${x.note ? ` — ${x.note}` : ""}`);
  }
  return L.join("\n");
}
