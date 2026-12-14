import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Conv = { id: string; last_message_at: string; last_read_at: string; other: { id: string; handle: string; name: string; hue: number } | null; last: string };

export async function listConversations(sb: SupabaseClient, uid: string): Promise<Conv[]> {
  const { data: mine } = await sb.from("conversation_members").select("conversation_id,last_read_at,conversation:conversations(last_message_at)").eq("user_id", uid);
  const ids = (mine ?? []).map((m) => m.conversation_id);
  if (!ids.length) return [];
  const [{ data: others }, { data: msgs }] = await Promise.all([
    sb.from("conversation_members").select("conversation_id, profile:profiles!conversation_members_user_id_fkey(id,handle,name,hue)").in("conversation_id", ids).neq("user_id", uid),
    sb.from("messages").select("conversation_id,body,sender_id,created_at").in("conversation_id", ids).order("created_at", { ascending: false }).limit(200),
  ]);
  return (mine ?? []).map((m) => {
    const o = (others ?? []).find((x) => x.conversation_id === m.conversation_id);
    const last = (msgs ?? []).find((x) => x.conversation_id === m.conversation_id);
    return {
      id: m.conversation_id,
      last_read_at: m.last_read_at,
      last_message_at: (m.conversation as unknown as { last_message_at: string })?.last_message_at ?? "",
      other: (o?.profile as unknown as Conv["other"]) ?? null,
      last: last ? `${last.sender_id === uid ? "You: " : ""}${last.body}` : "",
    };
  }).sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
}
