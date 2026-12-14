"use server";
import { z } from "zod";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";

export type LoginState = { sent?: string; error?: string } | null;

export async function sendMagicLink(_: LoginState, fd: FormData): Promise<LoginState> {
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const next = String(fd.get("next") ?? "/home");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/home";
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ? SITE_URL : `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`, shouldCreateUser: true },
  });
  if (error) return { error: error.status === 429 ? "Too many attempts. Wait a minute and try again." : "Couldn't send the link. Try again." };
  return { sent: email.data };
}
