"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/app/actions/social";

const ProfileIn = z.object({
  name: z.string().trim().min(1).max(80),
  handle: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/),
  bio: z.string().trim().max(400),
  since: z.string().trim().max(20),
  tags: z.string().max(200),
});

export async function saveProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, uid } = await getSession();
  const p = ProfileIn.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Handles are 3–30 lowercase letters, numbers or underscores." };
  const tags = p.data.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 6);
  const { error } = await supabase.from("profiles").update({ ...p.data, tags }).eq("id", uid);
  if (error) return { error: error.code === "23505" ? "That handle is taken." : "Couldn't save." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const bool = (fd: FormData, k: string) => fd.get(k) === "on";

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, uid, settings } = await getSession();
  const now = new Date().toISOString();
  const collect = bool(fd, "consent_collect"), share = bool(fd, "consent_share");
  const aud = String(fd.get("default_audience"));
  const dm = String(fd.get("dm_policy"));
  const { error } = await supabase.from("user_settings").update({
    consent_collect_at: collect ? settings.consent_collect_at ?? now : null,
    consent_share_at: share ? settings.consent_share_at ?? now : null,
    default_audience: ["everyone", "followers", "private"].includes(aud) ? aud : "everyone",
    large_text: bool(fd, "large_text"),
    low_energy: bool(fd, "low_energy"),
    email_digest: bool(fd, "email_digest"),
    checkin_reminder: bool(fd, "checkin_reminder"),
  }).eq("user_id", uid);
  await supabase.from("profiles").update({
    dm_policy: ["everyone", "followers", "nobody"].includes(dm) ? dm : "followers",
    show_streak: bool(fd, "show_streak"),
  }).eq("id", uid);
  if (error) return { error: "Couldn't save settings." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function completeOnboarding(fd: FormData) {
  const { supabase, uid } = await getSession({ allowNoConsent: true });
  if (fd.get("terms") !== "on") redirect("/welcome?error=terms");
  const now = new Date().toISOString();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (name) await supabase.from("profiles").update({ name }).eq("id", uid);
  const groups = fd.getAll("groups").map(String).slice(0, 10);
  if (groups.length) await supabase.from("group_members").insert(groups.map((g) => ({ group_id: g, user_id: uid })));
  await supabase.from("user_settings").update({
    onboarded_at: now,
    consent_collect_at: bool(fd, "consent_collect") ? now : null,
    consent_share_at: bool(fd, "consent_share") ? now : null,
  }).eq("user_id", uid);
  redirect("/home");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function deleteAccount(fd: FormData) {
  const { uid, email } = await getSession({ allowNoConsent: true });
  if (String(fd.get("confirm") ?? "").trim().toLowerCase() !== email.toLowerCase()) redirect("/account?error=confirm#data");
  const admin = createAdminClient();
  await admin.auth.admin.deleteUser(uid); // cascades to every table, health logs included
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}

/** Deletes all health logs but keeps the account, and withdraws consent to collect. */
export async function deleteHealthData() {
  const { supabase, uid } = await getSession();
  await supabase.from("tracker_entries").delete().eq("user_id", uid);
  await supabase.from("user_settings").update({ consent_collect_at: null, consent_share_at: null }).eq("user_id", uid);
  await supabase.from("profiles").update({ streak: 0 }).eq("id", uid);
  revalidatePath("/", "layout");
  redirect("/account?deleted=health#data");
}
