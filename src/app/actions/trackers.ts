"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { encryptJSON } from "@/lib/crypto";
import { getSession } from "@/lib/session";
import { isTracker, TRACKERS, validKey, periodKey, type TrackerId } from "@/lib/trackers/defs";
import { aad, getEntry, listEntries } from "@/lib/trackers/store";
import { BILLING_ENFORCED } from "@/lib/env";
import { todayLocal } from "@/lib/today";
import { addDays, parseYmd, ymd } from "@/lib/dates";

const n010 = z.union([z.number().min(0).max(10), z.literal("")]).optional();
const SCHEMAS: Partial<Record<TrackerId, z.ZodType>> = {
  checkin: z.object({
    spoons: z.union([z.number().int().min(0).max(12), z.literal("")]).optional(),
    pain: n010, fatigue: n010, fog: n010,
    sleep: z.union([z.number().min(0).max(24), z.literal("")]).optional(),
    quality: z.string().max(10).optional(), mood: z.string().max(10).optional(), note: z.string().max(4000).optional(),
  }).passthrough(),
  phq: z.object({
    q: z.array(z.union([z.number().int().min(0).max(3), z.literal(""), z.null(), z.undefined()])).max(9).optional(),
    diff: z.string().max(40).optional(),
  }).strict(),
  fpq: z.object({
    s: z.array(z.union([z.number().int().min(1).max(5), z.literal(""), z.null(), z.undefined()])).max(22).optional(),
    work: z.enum(["Yes", "No", ""]).optional(),
    w: z.array(z.union([z.number().int().min(1).max(5), z.literal(""), z.null(), z.undefined()])).max(5).optional(),
  }).strict(),
  rating: z.object({ cur: z.number().min(0).max(100).optional(), hist: z.record(z.string(), z.number().min(0).max(100)).optional() }).passthrough(),
};
const ANY = z.record(z.string(), z.unknown());

export type SaveResult = { ok: true } | { ok: false; error: string };

export async function saveEntry(tracker: string, key: string, data: unknown): Promise<SaveResult> {
  const { supabase, uid, settings, plan, profile } = await getSession();
  if (!isTracker(tracker)) return { ok: false, error: "Unknown tracker" };
  const def = TRACKERS[tracker];
  if (!validKey(def, key)) return { ok: false, error: "Bad period" };
  if (!settings.consent_collect_at) return { ok: false, error: "Turn on health logging in Account to save entries." };
  if (BILLING_ENFORCED && def.plus && plan === "free") return { ok: false, error: "This tracker is part of Spoonful Plus." };
  const parsed = (SCHEMAS[tracker] ?? ANY).safeParse(data);
  if (!parsed.success) return { ok: false, error: "Some values are out of range." };
  const json = JSON.stringify(parsed.data);
  if (json.length > 200_000) return { ok: false, error: "This entry is too large." };

  const { error } = await supabase.from("tracker_entries").upsert(
    { user_id: uid, tracker, period_key: key, data_enc: encryptJSON(parsed.data, aad(uid, tracker, key)), schema_version: 1 },
    { onConflict: "user_id,tracker,period_key" },
  );
  if (error) return { ok: false, error: "Couldn't save. Check your connection and try again." };

  if (tracker === "checkin" && profile.show_streak) {
    const { date } = await todayLocal();
    const rows = await listEntries(supabase, uid, "checkin", ymd(addDays(date, -400)));
    const have = new Set(rows.map((r) => r.key));
    let d = have.has(ymd(date)) ? date : addDays(date, -1), n = 0;
    while (have.has(ymd(d))) { n++; d = addDays(d, -1); }
    await supabase.from("profiles").update({ streak: n }).eq("id", uid);
  }
  return { ok: true };
}

export async function quickSpoons(spoons: number) {
  const { supabase, uid, settings } = await getSession();
  if (!settings.consent_collect_at) redirect("/account#privacy");
  const { ymd: key } = await todayLocal();
  const cur = (await getEntry(supabase, uid, "checkin", key)) ?? {};
  await saveEntry("checkin", key, { ...cur, spoons: Math.max(0, Math.min(12, Math.round(spoons))) });
  revalidatePath("/home");
}

export async function newMultiEntry(tracker: string, init?: Record<string, unknown>) {
  if (!isTracker(tracker) || TRACKERS[tracker].per !== "multi") return;
  const id = Math.random().toString(36).slice(2, 12).padEnd(8, "0");
  const res = await saveEntry(tracker, id, { ...TRACKERS[tracker].init(), ...(init ?? {}) });
  if (!res.ok) redirect(`/track/${tracker}?error=${encodeURIComponent(res.error)}`);
  redirect(`/track/${tracker}?id=${id}`);
}

export async function deleteEntry(tracker: string, key: string) {
  const { supabase, uid } = await getSession();
  if (!isTracker(tracker)) return;
  await supabase.from("tracker_entries").delete().eq("user_id", uid).eq("tracker", tracker).eq("period_key", key);
  redirect(`/track/${tracker}`);
}

/** Recomputes the summary card from the stored entry so a shared card always matches the log. */
export async function summaryCard(tracker: string, key: string) {
  const { supabase, uid } = await getSession();
  if (!isTracker(tracker)) return null;
  const def = TRACKERS[tracker];
  if (!def.card || !validKey(def, key)) return null;
  const rec = await getEntry(supabase, uid, tracker, key);
  return rec ? def.card(rec, key) : null;
}

export async function currentKey(tracker: TrackerId, d?: string) {
  const { date } = await todayLocal();
  return periodKey(TRACKERS[tracker].per, d ? parseYmd(d) : date);
}
