import { addDays, DAY_NAMES, fmt, monday, pad, parseYmd, ymd } from "@/lib/dates";
import type { Card } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Rec = Record<string, any>;
export type Period = "day" | "week" | "month" | "single" | "multi";
export type TrackerId =
  | "checkin" | "flare" | "food" | "activity" | "envelope" | "symptoms" | "weekly"
  | "mood" | "envprofile" | "rating" | "targets" | "routines" | "relapse" | "special" | "phq" | "fpq";

export type TrackerDef = {
  id: TrackerId;
  name: string;
  per: Period;
  kind: "Daily" | "Weekly" | "Monthly" | "Pacing plan" | "Screeners";
  desc: string;
  plus?: boolean; // Plus plan when billing is enforced
  label?: string; // multi: what one entry is called
  init: () => Rec;
  title?: (r: Rec) => string;
  card?: (r: Rec, key: string) => Card;
  campbell?: boolean; // adapted from Bruce Campbell's forms
};

export const SYMPTOMS = [
  "Fatigue", "Pain", "Fogginess / memory", "Poor sleep", "Depression / mood change", "Eyes / light sensitivity",
  "Abdominal pain", "Dizzy / balance problems", "Headache", "Joint pain", "Lymph node tenderness", "Sore throat",
];
export const RATING: [number, string][] = [
  [100, "Fully recovered. Normal activity level with no symptoms."],
  [90, "Normal activity level with mild symptoms at times."],
  [80, "Near normal activity level with some symptoms."],
  [70, "Able to work full time but with difficulty. Mostly mild symptoms."],
  [60, "Able to do about 6–7 hours of work a day. Mostly mild to moderate symptoms."],
  [50, "Able to do about 4–5 hours a day of work or similar activity at home. Daily rests required. Symptoms mostly moderate."],
  [40, "Able to leave house every day. Moderate symptoms on average. Able to do 3–4 hours a day of work or activity like housework, shopping, using computer."],
  [30, "Able to leave house several times a week. Moderate to severe symptoms much of the time. About 2 hours a day of work or activity."],
  [20, "Able to leave house once or twice a week. Moderate to severe symptoms. Able to concentrate for 1 hour or less per day."],
  [10, "Mostly bedridden. Severe symptoms."],
  [0, "Bedridden constantly. Unable to care for self."],
];
export const FLARE_SYMPTOMS: [string, string][] = [
  ["aura", "Preceded by aura"], ["one", "Primarily one-sided"], ["move", "Worse with movement"],
  ["throb", "Throbbing pain"], ["nausea", "Nausea"], ["light", "Sensitivity to light"],
  ["noise", "Sensitivity to noise"], ["smell", "Sensitivity to smell"], ["neck", "Neck pain"],
  ["sinus", "Sinus symptoms"], ["body", "Widespread body pain"], ["stiff", "Muscle stiffness"],
  ["tingle", "Tingling or numbness"],
];
export const TRIGGERS = [
  "Sleep deprivation", "Skipped meals", "Weather change", "Overexertion", "Stress", "Bright light",
  "Noise", "Food", "Travel", "Long sitting or standing",
];

/* PHQ-9 (Patient Health Questionnaire-9). Kroenke, Spitzer & Williams, 2001.
   Developed by Drs. Spitzer, Williams, Kroenke and colleagues with an educational grant from Pfizer Inc.
   "No permission required to reproduce, translate, display or distribute." */
export const PHQ9_ITEMS = [
  "Little interest or pleasure in doing things",
  "Feeling down, depressed, or hopeless",
  "Trouble falling or staying asleep, or sleeping too much",
  "Feeling tired or having little energy",
  "Poor appetite or overeating",
  "Feeling bad about yourself — or that you are a failure or have let yourself or your family down",
  "Trouble concentrating on things, such as reading the newspaper or watching television",
  "Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual",
  "Thoughts that you would be better off dead or of hurting yourself in some way",
];
export const PHQ9_OPTIONS: [number, string][] = [[0, "Not at all"], [1, "Several days"], [2, "More than half the days"], [3, "Nearly every day"]];
export const PHQ9_DIFFICULTY = ["Not difficult at all", "Somewhat difficult", "Very difficult", "Extremely difficult"];
const PHQ9_BANDS: [number, string][] = [[20, "Severe"], [15, "Moderately severe"], [10, "Moderate"], [5, "Mild"], [0, "Minimal"]];

export type Phq9Result = { score: number; answered: number; complete: boolean; severity: string | null; item9: number | null };
/** Totals the nine items (0–3 each, 0–27 overall). Severity is given only once every item is answered. */
export function phq9Score(r: { q?: unknown[] } | null | undefined): Phq9Result {
  const q = Array.isArray(r?.q) ? r!.q : [];
  const vals = Array.from({ length: 9 }, (_, i) => {
    const v = q[i];
    return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 3 ? v : null;
  });
  const answered = vals.filter((v) => v != null).length;
  const score = vals.reduce<number>((s, v) => s + (v ?? 0), 0);
  const complete = answered === 9;
  return { score, answered, complete, severity: complete ? PHQ9_BANDS.find(([min]) => score >= min)![1] : null, item9: vals[8] };
}

/* FPQ (Fibromyalgia Participation Questionnaire). Farin, Ullrich & Hauer, Health and Quality of Life Outcomes 2013, 11:135.
   Item wording from the English translation of the Turkish validation form (Altan et al., Eur J Rheumatol 2018).
   Scales from the original paper: social life (FPQ-S, 11 items), daily life (FPQ-D, 11), work life (FPQ-W, 5). */
export const FPQ_ITEMS: [string, "S" | "D"][] = [
  ["Going out to eat in your free time?", "D"],
  ["Giving money or receiving change when paying for something (e.g., while shopping)?", "D"],
  ["Attending birthday celebrations with many guests?", "S"],
  ["Inviting a few friends to your home?", "S"],
  ["Traveling between cities (long-distance travel)?", "S"],
  ["Keeping up with your daily appointments?", "D"],
  ["Attending cultural activities (concerts, cinema, theater)?", "S"],
  ["Pursuing your hobbies?", "S"],
  ["Handling your own official paperwork (insurance or financial matters)?", "D"],
  ["Balancing your private life with your job or household chores?", "S"],
  ["Trying to carry out your usual activities the day after a very active day?", "S"],
  ["Organizing celebrations for friends or family?", "S"],
  ["Meeting up with your friends?", "D"],
  ["Taking care of your daily tasks (such as work, housework, personal life)?", "S"],
  ["Spending time together with your spouse/partner?", "S"],
  ["Talking on the phone with people outside your immediate family/close circle?", "D"],
  ["Going out at night or going out for entertainment/fun?", "S"],
  ["Doing your shopping?", "D"],
  ["Scheduling/planning your private life?", "D"],
  ["Making decisions in everyday life?", "D"],
  ["When an unexpected guest arrives?", "D"],
  ["Going to the bank (e.g., withdrawing money, making transfers)?", "D"],
];
export const FPQ_WORK_ITEMS = [
  "Performing occupational activities such as carrying things or working on a computer?",
  "Doing your work at the required pace/speed?",
  "Concentrating on your work?",
  "Performing multiple tasks at the same time (multitasking)?",
  "Fulfilling your job responsibilities?",
];
export const FPQ_OPTIONS: [number, string][] = [[1, "No difficulty"], [2, "Mild difficulty"], [3, "Moderate difficulty"], [4, "Severe difficulty"], [5, "Impossible"]];

export type FpqScale = { score: number | null; answered: number; of: number };
const fpqValid = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);
/** Sum of a scale's items rescaled to 0–100, where 100 is the best possible participation (no difficulty).
    Only scored once every item in the scale is answered. */
function fpqScale(vals: (number | null)[]): FpqScale {
  const answered = vals.filter((v) => v != null).length;
  if (answered < vals.length) return { score: null, answered, of: vals.length };
  const sum = vals.reduce<number>((s, v) => s + v!, 0);
  return { score: Math.round((100 * (5 * vals.length - sum)) / (4 * vals.length)), answered, of: vals.length };
}
export function fpqScore(r: { s?: unknown[]; work?: unknown; w?: unknown[] } | null | undefined) {
  const s = Array.isArray(r?.s) ? r!.s : [];
  const w = Array.isArray(r?.w) ? r!.w : [];
  const vals = FPQ_ITEMS.map((_, i) => fpqValid(s[i]));
  const working = r?.work === "Yes";
  return {
    social: fpqScale(vals.filter((_, i) => FPQ_ITEMS[i][1] === "S")),
    daily: fpqScale(vals.filter((_, i) => FPQ_ITEMS[i][1] === "D")),
    work: working ? fpqScale(FPQ_WORK_ITEMS.map((_, i) => fpqValid(w[i]))) : null,
    working,
  };
}

const num = (x: unknown) => (x === "" || x == null || isNaN(Number(x)) ? null : Number(x));
export const avg = (a: unknown[]) => {
  const v = a.map(num).filter((x): x is number => x != null);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
};
export const f1 = (x: number | null) => (x == null ? "–" : String(Math.round(x * 10) / 10));
const s = (x: unknown) => (x === "" || x == null ? "–" : String(x));

const T: Record<TrackerId, TrackerDef> = {
  checkin: {
    id: "checkin", name: "Daily check-in", per: "day", kind: "Daily",
    desc: "Spoons, pain, fatigue, fog, sleep and mood in under a minute.",
    init: () => ({}),
    card: (r, k) => ({
      title: `Daily check-in · ${fmt(parseYmd(k))}`,
      stats: [["Spoons", s(r.spoons)], ["Pain", s(r.pain)], ["Fatigue", s(r.fatigue)], ["Fog", s(r.fog)], ["Sleep", r.sleep ? `${r.sleep} h` : "–"]],
    }),
  },
  flare: {
    id: "flare", name: "Pain & flare diary", per: "day", kind: "Daily",
    desc: "Log a flare or headache: symptoms, pain over the day, treatments, impact and triggers.",
    init: () => ({ sy: {}, pain: [{}], tx: [{}], trig: [], dis: {} }),
    card: (r, k) => {
      const peak = Math.max(0, ...(r.pain ?? []).map((p: Rec) => num(p.rating) ?? 0));
      return {
        title: `Flare diary · ${fmt(parseYmd(k))}`,
        stats: [["Peak pain", peak ? String(peak) : "–"], ["Duration", r.dh || r.dm ? `${r.dh || 0}h ${r.dm || 0}m` : "–"], ["Triggers", (r.trig ?? []).join(", ") || "–"]],
      };
    },
  },
  food: {
    id: "food", name: "Food & vitals log", per: "day", kind: "Daily", plus: true,
    desc: "Meals and nutrients, blood sugar and pressure, water and activity.",
    init: () => ({ food: [{}, {}, {}], bp: [{}, {}], ex: [{}], water: 0 }),
    card: (r, k) => ({
      title: `Food & vitals · ${fmt(parseYmd(k))}`,
      stats: [["Water", `${r.water || 0} cups`], ["Calories", String((r.food ?? []).reduce((t: number, x: Rec) => t + (num(x.cal) ?? 0), 0))]],
    }),
  },
  activity: {
    id: "activity", name: "Activity log", per: "week", kind: "Weekly", plus: true, campbell: true,
    desc: "Sleep, rest, activities and symptom severity for each day of the week.",
    init: () => ({ d: Array.from({ length: 7 }, () => ({})) }),
    card: (r, k) => ({
      title: `Activity log · week of ${fmt(parseYmd(k))}`,
      stats: [["Avg sleep", `${f1(avg((r.d ?? []).map((x: Rec) => x?.sleep)))} h`], ["Avg pain", f1(avg((r.d ?? []).map((x: Rec) => x?.pain)))], ["Avg rating", f1(avg((r.d ?? []).map((x: Rec) => x?.rate)))]],
    }),
  },
  envelope: {
    id: "envelope", name: "Envelope log", per: "week", kind: "Weekly", plus: true, campbell: true,
    desc: "Energy, activity and symptom levels morning, afternoon and evening.",
    init: () => ({ d: Array.from({ length: 7 }, () => [{}, {}, {}]) }),
    card: (r, k) => {
      const all = (r.d ?? []).flat().filter(Boolean);
      return {
        title: `Envelope log · week of ${fmt(parseYmd(k))}`,
        stats: [["Energy", f1(avg(all.map((x: Rec) => x.e)))], ["Activity", f1(avg(all.map((x: Rec) => x.a)))], ["Symptoms", f1(avg(all.map((x: Rec) => x.s)))]],
      };
    },
  },
  symptoms: {
    id: "symptoms", name: "Symptom log", per: "week", kind: "Weekly", plus: true, campbell: true,
    desc: "Rate twelve common symptoms, plus your own, every day.",
    init: () => ({ v: [], custom: ["", "", ""] }),
    card: (r, k) => {
      const names = SYMPTOMS.concat(r.custom ?? []);
      const top = (r.v ?? [])
        .map((row: unknown[], i: number) => [names[i], avg(row ?? [])] as [string, number | null])
        .filter((x: [string, number | null]) => x[1] != null && x[0])
        .sort((a: [string, number], b: [string, number]) => b[1] - a[1])
        .slice(0, 3);
      return {
        title: `Symptom log · week of ${fmt(parseYmd(k))}`,
        stats: top.length ? top.map(([n, v]: [string, number]) => [n, f1(v)] as [string, string]) : [["Logged", "No ratings yet"]],
      };
    },
  },
  weekly: {
    id: "weekly", name: "My weekly schedule", per: "week", kind: "Weekly", plus: true, campbell: true,
    desc: "Plan mornings, afternoons and evenings, leaving room for rest.",
    init: () => ({ s: {} }),
  },
  mood: {
    id: "mood", name: "Daily mood chart", per: "month", kind: "Monthly", plus: true,
    desc: "Highs and lows, sleep, anxiety, irritability, medication and alcohol for the month.",
    init: () => ({ m: {}, d: {}, meds: [{ name: "" }, { name: "" }, { name: "" }, { name: "" }] }),
    card: (r, k) => ({
      title: `Mood chart · ${parseYmd(k).toLocaleDateString("en-US", { month: "long" })}`,
      stats: [["Days marked", String(Object.values(r.m ?? {}).filter((a) => Array.isArray(a) && a.length).length)], ["Avg sleep", `${f1(avg(Object.values(r.d ?? {}).map((x) => (x as Rec)?.sl)))} h`]],
    }),
  },
  envprofile: {
    id: "envprofile", name: "Energy envelope", per: "single", kind: "Pacing plan", plus: true, campbell: true,
    desc: "Your personal profile of limits: activity, rest, moods, stressors and goals.",
    init: () => ({}),
  },
  rating: {
    id: "rating", name: "CFS/FM rating scale", per: "single", kind: "Pacing plan", campbell: true,
    desc: "Place yourself on the 0–100 functional scale and see how it changes.",
    init: () => ({ hist: {} }),
    card: (r) => ({ title: "CFS/FM rating", stats: [["Current", s(r.cur)], ["Entries", String(Object.keys(r.hist ?? {}).length)]] }),
  },
  targets: {
    id: "targets", name: "My targets", per: "multi", kind: "Pacing plan", plus: true, campbell: true, label: "target",
    desc: "Set a small, specific target, rate your confidence and record results.",
    init: () => ({ res: [{}, {}, {}, {}, {}] }),
    title: (r) => r.what || "Untitled target",
    card: (r) => ({ title: `Target: ${r.what || "untitled"}`, stats: [["How much", s(r.much)], ["How often", s(r.often)], ["Confidence", s(r.conf)]] }),
  },
  routines: {
    id: "routines", name: "Daily routines", per: "single", kind: "Pacing plan", plus: true, campbell: true,
    desc: "Morning, afternoon, evening and bedtime routines that keep you steady.",
    init: () => ({ m: ["", ""], a: ["", ""], e: ["", ""], b: ["", ""] }),
  },
  relapse: {
    id: "relapse", name: "Relapse worksheet", per: "single", kind: "Pacing plan", plus: true, campbell: true,
    desc: "Know your triggers and warning signs, and plan your response.",
    init: () => ({ tr: ["", ""], ws: ["", ""], rs: ["", ""], av: ["", ""] }),
  },
  phq: {
    id: "phq", name: "PHQ-9 depression screener", per: "day", kind: "Screeners",
    desc: "Nine questions about the last two weeks. A screening tool to share with your clinician, not a diagnosis.",
    init: () => ({ q: [] }),
    // No summary card: answers, including thoughts of self-harm, are never shared in posts.
  },
  fpq: {
    id: "fpq", name: "Fibromyalgia participation questionnaire (FPQ)", per: "day", kind: "Screeners",
    desc: "How much fibromyalgia has limited your social life, daily life and work over the last 4 weeks.",
    init: () => ({ s: [], w: [] }),
    card: (r, k) => {
      const f = fpqScore(r);
      const v = (x: FpqScale | null) => (x?.score == null ? "–" : `${x.score} / 100`);
      return { title: `Participation (FPQ) · ${fmt(parseYmd(k))}`, stats: [["Social life", v(f.social)], ["Daily life", v(f.daily)], ...(f.work ? [["Work", v(f.work)] as [string, string]] : [])] };
    },
  },
  special: {
    id: "special", name: "Special event worksheet", per: "multi", kind: "Pacing plan", plus: true, campbell: true, label: "event",
    desc: "Plan actions before, during and after a holiday, trip or big day.",
    init: () => ({ before: ["", ""], during: ["", ""], after: ["", ""] }),
    title: (r) => r.event || "Untitled event",
  },
};
export const TRACKERS = T;
export const isTracker = (x: string): x is TrackerId => x in T;

export const GROUPS: [string, TrackerId[]][] = [
  ["Daily", ["checkin", "flare", "food"]],
  ["Weekly", ["activity", "envelope", "symptoms", "weekly"]],
  ["Monthly", ["mood"]],
  ["Pacing plan", ["envprofile", "rating", "targets", "routines", "relapse", "special"]],
  ["Screeners", ["phq", "fpq"]],
];

export const SOURCE_NOTE =
  "Adapted from forms in The Patient's Guide to Chronic Fatigue Syndrome and Fibromyalgia by Bruce Campbell (2006).";

/** Period key for a dated tracker, from any date in the period. */
export function periodKey(per: Period, d: Date): string {
  if (per === "day") return ymd(d);
  if (per === "week") return ymd(monday(d));
  if (per === "month") return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
  return "main";
}
export function periodLabel(per: Period, key: string): string {
  const d = parseYmd(key);
  if (per === "day") return fmt(d, { weekday: "long", month: "long", day: "numeric" });
  if (per === "week") return `${fmt(d)} – ${fmt(addDays(d, 6))}`;
  if (per === "month") return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return "";
}
export function shiftPeriod(per: Period, key: string, n: number): string {
  const d = parseYmd(key);
  if (per === "day") return ymd(addDays(d, n));
  if (per === "week") return ymd(addDays(d, 7 * n));
  return ymd(new Date(d.getFullYear(), d.getMonth() + n, 1));
}
export const weekDates = (key: string) => Array.from({ length: 7 }, (_, i) => addDays(parseYmd(key), i));
export { DAY_NAMES };

/** Validates a period key for a tracker. */
export function validKey(def: TrackerDef, key: string) {
  if (def.per === "single") return key === "main";
  if (def.per === "multi") return /^[a-z0-9]{6,20}$/.test(key);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return periodKey(def.per, parseYmd(key)) === key;
}
