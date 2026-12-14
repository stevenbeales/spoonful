import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Settings } from "@/lib/types";

/** Signed-in member, their profile and private settings. Redirects to /login or /welcome. */
export const getSession = cache(async (opts: { allowNoConsent?: boolean } = {}) => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub as string | undefined;
  if (!uid) redirect("/login");
  const [{ data: profile }, { data: settings }, { data: sub }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", uid).single(),
    supabase.from("user_settings").select("*").eq("user_id", uid).single(),
    supabase.from("subscriptions").select("plan,status,current_period_end").eq("user_id", uid).maybeSingle(),
  ]);
  if (!profile || !settings) redirect("/login?error=profile");
  if (!opts.allowNoConsent && !(settings as Settings).onboarded_at) redirect("/welcome");
  const active = sub && ["active", "trialing", "past_due"].includes(sub.status);
  const plan: "free" | "plus" | "care" = active ? (sub!.plan as "plus" | "care") : "free";
  return { supabase, uid, email: (claims!.claims.email as string) ?? "", profile: profile as Profile, settings: settings as Settings, plan };
});
