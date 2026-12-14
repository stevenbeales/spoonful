import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cronAuthorized, sendEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/env";

// Daily: a gentle check-in reminder to members who opted in. No health details in the email.
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const { data: rows } = await admin.from("user_settings").select("user_id").eq("checkin_reminder", true).not("consent_collect_at", "is", null);
  let sent = 0;
  for (const r of rows ?? []) {
    const { data: u } = await admin.auth.admin.getUserById(r.user_id);
    if (!u.user?.email) continue;
    const ok = await sendEmail(u.user.email, "A gentle nudge to check in",
      `How are your spoons today? Your check-in takes under a minute:\n${SITE_URL}/track/checkin\n\nTurn these reminders off any time in Account.`);
    if (ok) sent++;
  }
  return NextResponse.json({ sent });
}
