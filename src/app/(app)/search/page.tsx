import Link from "next/link";
import { getSession } from "@/lib/session";
import { fetchPosts } from "@/lib/posts";
import { Avatar } from "@/components/avatar";
import { PostCard } from "@/components/post-card";

export const metadata = { title: "Search" };

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { supabase, uid, settings } = await getSession();
  const like = `%${q.replace(/[%_,()]/g, "")}%`;
  const [people, groups, posts] = q
    ? await Promise.all([
        supabase.from("profiles").select("id,handle,name,hue").or(`name.ilike.${like},handle.ilike.${like},bio.ilike.${like}`).neq("id", uid).limit(12),
        supabase.from("groups").select("slug,name,description").or(`name.ilike.${like},description.ilike.${like}`).limit(12),
        fetchPosts(supabase, { search: q, limit: 20 }),
      ])
    : [{ data: [] }, { data: [] }, []];
  return (
    <>
      <h1>Search</h1>
      <form action="/search" style={{ margin: "10px 0 18px", display: "flex", gap: 8 }}>
        <input className="in" name="q" defaultValue={q} placeholder="Search people, groups and posts" aria-label="Search" />
        <button className="btn">Search</button>
      </form>
      {!q ? <p className="mute">Try &ldquo;sleep&rdquo;, &ldquo;pacing&rdquo; or a member&apos;s name.</p> : (
        <>
          <h2>People</h2>
          {people.data?.length ? <div className="tiles">{people.data.map((u) => <Link key={u.id} className="card tile rowi" href={`/u/${u.handle}`}><Avatar u={u} link={false} /><span><b>{u.name}</b><br /><small className="mute">@{u.handle}</small></span></Link>)}</div> : <p className="mute">No people found.</p>}
          <h2 style={{ marginTop: 18 }}>Groups</h2>
          {groups.data?.length ? <div className="tiles">{groups.data.map((g) => <Link key={g.slug} className="card tile" href={`/groups/${g.slug}`}><b>{g.name}</b><span className="mute">{g.description}</span></Link>)}</div> : <p className="mute">No groups found.</p>}
          <h2 style={{ marginTop: 18 }}>Posts</h2>
          <div className="stackv">{posts.length ? posts.map((p) => <PostCard key={p.id} p={p} me={uid} low={settings.low_energy} />) : <p className="mute">No posts found.</p>}</div>
        </>
      )}
    </>
  );
}
