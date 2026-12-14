import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cronAuthorized, sendEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/env";

// Weekly: unread notification count and new posts in the member's groups.
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: rows } = await admin.from("user_settings").select("user_id").eq("email_digest", true);
  let sent = 0;
  for (const r of rows ?? []) {
    const [{ count: unread }, { data: gm }] = await Promise.all([
      admin.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", r.user_id).is("read_at", null),
      admin.from("group_members").select("group_id").eq("user_id", r.user_id),
    ]);
    const ids = (gm ?? []).map((g) => g.group_id);
    const { count: posts } = ids.length
      ? await admin.from("posts").select("id", { count: "exact", head: true }).in("group_id", ids).eq("audience", "everyone").eq("hidden", false).gte("created_at", since)
      : { count: 0 };
    if (!unread && !posts) continue;
    const { data: u } = await admin.auth.admin.getUserById(r.user_id);
    if (!u.user?.email) continue;
    if (await sendEmail(u.user.email, "Your week on Spoonful",
      `${posts ?? 0} new posts in your groups and ${unread ?? 0} unread notifications.\n${SITE_URL}/home\n\nTurn off the weekly digest in Account.`)) sent++;
  }
  return NextResponse.json({ sent });
}
