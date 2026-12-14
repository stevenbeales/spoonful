import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isTracker } from "@/lib/trackers/defs";
import { decryptJSON } from "@/lib/crypto";
import { aad } from "@/lib/trackers/store";

// Everything Spoonful holds about the signed-in member, health logs decrypted.
export async function GET() {
  const { supabase, uid, email, profile, settings } = await getSession({ allowNoConsent: true });
  const q = (t: string, col = "user_id") => supabase.from(t).select("*").eq(col, uid);
  const [posts, comments, reactions, follows, groups, msgs, rsvps, entries] = await Promise.all([
    q("posts", "author_id"), q("comments", "author_id"), q("reactions"), q("follows", "follower_id"),
    q("group_members"), q("messages", "sender_id"), q("event_rsvps"),
    supabase.from("tracker_entries").select("tracker,period_key,data_enc,created_at,updated_at").eq("user_id", uid),
  ]);
  const logs = (entries.data ?? []).map((e) => {
    let data: unknown = null;
    try { data = isTracker(e.tracker) ? decryptJSON(e.data_enc, aad(uid, e.tracker, e.period_key)) : null; } catch { data = "unreadable"; }
    return { tracker: e.tracker, period: e.period_key, created_at: e.created_at, updated_at: e.updated_at, data };
  });
  const body = {
    exported_at: new Date().toISOString(), email, profile, settings,
    posts: posts.data, comments: comments.data, reactions: reactions.data, following: follows.data,
    groups: groups.data, messages_sent: msgs.data, meetup_rsvps: rsvps.data, health_logs: logs,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="spoonful-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
