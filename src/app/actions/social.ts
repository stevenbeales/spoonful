"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { screen } from "@/lib/screening";
import { summaryCard } from "@/app/actions/trackers";
import { createAdminClient } from "@/lib/supabase/admin";

const PostIn = z.object({
  body: z.string().trim().min(1).max(5000),
  group_id: z.string().uuid().optional().or(z.literal("")),
  audience: z.enum(["everyone", "followers", "private"]),
  content_note: z.string().trim().max(80).optional(),
  share_tracker: z.string().max(20).optional(),
  share_key: z.string().max(40).optional(),
});

export type ActionState = { error?: string; ok?: boolean } | null;

export async function createPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, uid, settings } = await getSession();
  const p = PostIn.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Write something first (up to 5,000 characters)." };
  let card = null;
  if (p.data.share_tracker && p.data.share_key) {
    if (!settings.consent_share_at) return { error: "Turn on sharing summaries in Account before sharing a log." };
    card = await summaryCard(p.data.share_tracker, p.data.share_key);
    if (!card) return { error: "Couldn't find that log entry to share." };
  }
  const { hold } = screen(p.data.body);
  const { data: post, error } = await supabase.from("posts").insert({
    author_id: uid,
    body: p.data.body,
    group_id: p.data.group_id || null,
    audience: p.data.audience,
    content_note: p.data.content_note || null,
    card,
  }).select("id").single();
  if (error || !post) return { error: error?.message.includes("row-level") ? "Join the group to post there." : "Couldn't post. Try again." };
  if (hold) {
    // Hold for review: hidden from everyone but the author until a moderator approves it.
    const admin = createAdminClient();
    await admin.from("posts").update({ hidden: true, flagged: true }).eq("id", post.id);
    await admin.from("reports").insert({ reporter_id: uid, post_id: post.id, reason: "Automated screening: possible selling or cure claims" });
  }
  revalidatePath("/home");
  if (p.data.group_id) revalidatePath("/groups");
  return { ok: true };
}

export async function deletePost(id: string) {
  const { supabase } = await getSession();
  await supabase.from("posts").delete().eq("id", id);
  revalidatePath("/", "layout");
}

export async function toggleReaction(postId: string, kind: "hug" | "metoo" | "spoon") {
  const { supabase, uid } = await getSession();
  if (!["hug", "metoo", "spoon"].includes(kind)) return;
  const { data } = await supabase.from("reactions").select("kind").eq("post_id", postId).eq("user_id", uid).eq("kind", kind).maybeSingle();
  if (data) await supabase.from("reactions").delete().eq("post_id", postId).eq("user_id", uid).eq("kind", kind);
  else await supabase.from("reactions").insert({ post_id: postId, user_id: uid, kind });
  revalidatePath("/", "layout");
}

export async function addComment(postId: string, fd: FormData) {
  const { supabase, uid } = await getSession();
  const body = String(fd.get("body") ?? "").trim().slice(0, 2000);
  if (!body) return;
  await supabase.from("comments").insert({ post_id: postId, author_id: uid, body });
  revalidatePath("/", "layout");
}

export async function report(fd: FormData) {
  const { supabase, uid } = await getSession();
  const reason = String(fd.get("reason") ?? "").slice(0, 200) || "Other";
  const post_id = String(fd.get("post_id") ?? "") || null;
  const comment_id = String(fd.get("comment_id") ?? "") || null;
  await supabase.from("reports").insert({ reporter_id: uid, post_id, comment_id, reason });
}

export async function toggleFollow(otherId: string) {
  const { supabase, uid } = await getSession();
  const { data } = await supabase.from("follows").select("followee_id").eq("follower_id", uid).eq("followee_id", otherId).maybeSingle();
  if (data) await supabase.from("follows").delete().eq("follower_id", uid).eq("followee_id", otherId);
  else await supabase.from("follows").insert({ follower_id: uid, followee_id: otherId });
  revalidatePath("/", "layout");
}

export async function toggleBlock(otherId: string) {
  const { supabase, uid } = await getSession();
  const { data } = await supabase.from("blocks").select("blocked_id").eq("blocker_id", uid).eq("blocked_id", otherId).maybeSingle();
  if (data) await supabase.from("blocks").delete().eq("blocker_id", uid).eq("blocked_id", otherId);
  else {
    await supabase.from("blocks").insert({ blocker_id: uid, blocked_id: otherId });
    await supabase.from("follows").delete().eq("follower_id", uid).eq("followee_id", otherId);
  }
  revalidatePath("/", "layout");
}

export async function toggleMembership(groupId: string) {
  const { supabase, uid } = await getSession();
  const { data } = await supabase.from("group_members").select("user_id").eq("group_id", groupId).eq("user_id", uid).maybeSingle();
  if (data) await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", uid);
  else await supabase.from("group_members").insert({ group_id: groupId, user_id: uid });
  revalidatePath("/", "layout");
}

export async function toggleRsvp(eventId: string) {
  const { supabase, uid } = await getSession();
  const { data } = await supabase.from("event_rsvps").select("user_id").eq("event_id", eventId).eq("user_id", uid).maybeSingle();
  if (data) await supabase.from("event_rsvps").delete().eq("event_id", eventId).eq("user_id", uid);
  else await supabase.from("event_rsvps").insert({ event_id: eventId, user_id: uid });
  revalidatePath("/events");
}

export async function startConversation(otherId: string) {
  const { supabase } = await getSession();
  const { data, error } = await supabase.rpc("start_conversation", { other: otherId });
  if (error || !data) redirect(`/messages?error=${encodeURIComponent(error?.message ?? "Couldn't start a conversation")}`);
  redirect(`/messages/${data}`);
}

export async function sendMessage(conversationId: string, body: string) {
  const { supabase, uid } = await getSession();
  const text = body.trim().slice(0, 4000);
  if (!text) return { error: "Empty" };
  const { data, error } = await supabase.from("messages")
    .insert({ conversation_id: conversationId, sender_id: uid, body: text })
    .select("id,sender_id,body,created_at").single();
  return error || !data ? { error: "Couldn't send." } : { ok: true, message: data as { id: string; sender_id: string; body: string; created_at: string } };
}

export async function markConversationRead(conversationId: string) {
  const { supabase, uid } = await getSession();
  await supabase.from("conversation_members").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", conversationId).eq("user_id", uid);
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", uid).eq("conversation_id", conversationId).is("read_at", null);
}

export async function markAllRead() {
  const { supabase, uid } = await getSession();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", uid).is("read_at", null);
  revalidatePath("/", "layout");
}

export async function setFeed(fd: FormData) {
  const v = String(fd.get("feed"));
  redirect(`/home?feed=${["all", "following", "groups"].includes(v) ? v : "all"}`);
}
