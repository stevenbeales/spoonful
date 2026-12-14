import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptJSON } from "@/lib/crypto";
import type { Rec, TrackerId } from "@/lib/trackers/defs";

export const aad = (uid: string, tracker: string, key: string) => `${uid}:${tracker}:${key}`;

type Row = { period_key: string; data_enc: string; updated_at: string };

function open(uid: string, tracker: string, row: Row): Rec | null {
  try {
    return decryptJSON<Rec>(row.data_enc, aad(uid, tracker, row.period_key));
  } catch {
    return null;
  }
}

export async function getEntry(sb: SupabaseClient, uid: string, tracker: TrackerId, key: string) {
  const { data } = await sb
    .from("tracker_entries")
    .select("period_key,data_enc,updated_at")
    .eq("user_id", uid).eq("tracker", tracker).eq("period_key", key)
    .maybeSingle();
  return data ? open(uid, tracker, data as Row) : null;
}

/** All entries for a tracker, optionally from a period key onward (keys are ISO dates for dated trackers). */
export async function listEntries(sb: SupabaseClient, uid: string, tracker: TrackerId, fromKey?: string) {
  let q = sb.from("tracker_entries").select("period_key,data_enc,updated_at")
    .eq("user_id", uid).eq("tracker", tracker).order("period_key");
  if (fromKey) q = q.gte("period_key", fromKey);
  const { data } = await q;
  return (data as Row[] | null ?? [])
    .map((r) => ({ key: r.period_key, updated: r.updated_at, data: open(uid, tracker, r) }))
    .filter((r): r is { key: string; updated: string; data: Rec } => r.data != null);
}

export async function lastUpdated(sb: SupabaseClient, uid: string) {
  const { data } = await sb.from("tracker_entries").select("tracker,updated_at").eq("user_id", uid);
  const m: Record<string, string> = {};
  for (const r of data ?? []) if (!m[r.tracker] || r.updated_at > m[r.tracker]) m[r.tracker] = r.updated_at;
  return m;
}
