import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostRow } from "@/lib/types";

export const POST_SELECT =
  "id,author_id,group_id,body,audience,content_note,card,created_at,hidden,flagged," +
  "author:profiles!posts_author_id_fkey(id,handle,name,hue),group:groups(slug,name),reactions(user_id,kind)," +
  "comments(id,body,created_at,author_id,author:profiles!comments_author_id_fkey(id,handle,name,hue))";

type Filter = { authors?: string[]; groupIds?: string[]; groupId?: string; authorId?: string; search?: string; limit?: number; before?: string };

export async function fetchPosts(sb: SupabaseClient, f: Filter = {}): Promise<PostRow[]> {
  let q = sb.from("posts").select(POST_SELECT).order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "comments", ascending: true }).limit(f.limit ?? 30);
  if (f.authors) q = q.in("author_id", f.authors.length ? f.authors : ["00000000-0000-0000-0000-000000000000"]);
  if (f.groupIds) q = q.in("group_id", f.groupIds.length ? f.groupIds : ["00000000-0000-0000-0000-000000000000"]);
  if (f.groupId) q = q.eq("group_id", f.groupId);
  if (f.authorId) q = q.eq("author_id", f.authorId);
  if (f.search) q = q.ilike("body", `%${f.search.replace(/[%_]/g, "")}%`);
  if (f.before) q = q.lt("created_at", f.before);
  const { data } = await q;
  return (data as unknown as PostRow[]) ?? [];
}
