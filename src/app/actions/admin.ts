"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";

async function mod() {
  const s = await getSession();
  if (!["moderator", "admin"].includes(s.profile.role)) throw new Error("Moderators only");
  return s;
}

export async function setPostHidden(postId: string, hide: boolean) {
  const { supabase } = await mod();
  await supabase.rpc("moderate_post", { p: postId, hide });
  revalidatePath("/admin");
}

export async function resolveReport(reportId: string, outcome: "actioned" | "dismissed") {
  const { supabase } = await mod();
  await supabase.rpc("resolve_report", { r: reportId, outcome });
  revalidatePath("/admin");
}

const EventIn = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(2000),
  format: z.string().trim().min(1).max(60),
  starts_at: z.string().min(10),
  join_url: z.string().url().regex(/^https:\/\//).optional().or(z.literal("")),
  tz_offset: z.coerce.number().int().min(-900).max(900),
});

export async function createEvent(fd: FormData) {
  const { supabase, uid } = await mod();
  const p = EventIn.safeParse(Object.fromEntries(fd));
  if (!p.success) return;
  // datetime-local has no zone: apply the moderator's browser offset (minutes, as getTimezoneOffset gives).
  const local = new Date(`${p.data.starts_at}:00Z`);
  const starts = new Date(local.getTime() + p.data.tz_offset * 60_000);
  await supabase.from("events").insert({
    title: p.data.title, description: p.data.description, format: p.data.format,
    starts_at: starts.toISOString(), host_id: uid, join_url: p.data.join_url || null,
  });
  revalidatePath("/events");
  revalidatePath("/admin");
}

export async function deleteEvent(id: string) {
  const { supabase } = await mod();
  await supabase.from("events").delete().eq("id", id);
  revalidatePath("/events");
}
