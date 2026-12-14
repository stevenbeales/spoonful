import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { fetchPosts } from "@/lib/posts";
import { toggleMembership } from "@/app/actions/social";
import { PostCard } from "@/components/post-card";
import { ComposeButton } from "@/components/composer";
import { Rail } from "@/components/rail";

const DEFAULT_RULES = [
  "Lead with kindness. Assume people are doing their best on limited energy.",
  "Share what worked for you; offer advice only when asked.",
  "No selling, no miracle cures, no medical claims.",
  "Use a content note for flares, mental health or medication detail.",
];

export default async function Group({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, uid, settings } = await getSession();
  const { data: g } = await supabase.from("groups").select("*").eq("slug", slug).maybeSingle();
  if (!g) notFound();
  const [{ data: m }, posts, { data: mine }] = await Promise.all([
    supabase.from("group_members").select("user_id").eq("group_id", g.id).eq("user_id", uid).maybeSingle(),
    fetchPosts(supabase, { groupId: g.id }),
    supabase.from("group_members").select("group:groups(id,name)").eq("user_id", uid),
  ]);
  const groups = (mine ?? []).map((x) => x.group as unknown as { id: string; name: string }).filter(Boolean);
  return (
    <div className="cols">
      <div className="stackv">
        <section className="gh">
          <Link href="/groups" style={{ color: "#e3d5f0", textDecoration: "none" }}>← Groups</Link>
          <h1>{g.name}</h1>
          <p style={{ margin: 0, opacity: 0.85 }}>{g.description}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <form action={toggleMembership.bind(null, g.id)}><button className="btn">{m ? "Leave group" : "Join group"}</button></form>
            {m ? <ComposeButton groups={groups} groupId={g.id} defaultAudience={settings.default_audience} label="Post here" className="btn ghost" /> : null}
            <span style={{ opacity: 0.8 }}>{g.member_count.toLocaleString()} members</span>
          </div>
        </section>
        <section className="card">
          <h3>Group guidelines</h3>
          <ul className="ul">{[...DEFAULT_RULES, ...(g.guidelines ?? [])].map((r: string) => <li key={r}>{r}</li>)}</ul>
        </section>
        {posts.length ? posts.map((p) => <PostCard key={p.id} p={p} me={uid} low={settings.low_energy} />) : <div className="card empty mute">No posts yet. Start the conversation.</div>}
      </div>
      <Rail sb={supabase} uid={uid} />
    </div>
  );
}
