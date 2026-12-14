import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { fetchPosts } from "@/lib/posts";
import { startConversation, toggleBlock, toggleFollow } from "@/app/actions/social";
import { Avatar } from "@/components/avatar";
import { PostCard } from "@/components/post-card";
import { Rail } from "@/components/rail";
import { ConfirmSubmit } from "@/components/confirm";

export default async function UserPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const { supabase, uid, settings } = await getSession();
  const { data: u } = await supabase.from("profiles").select("*").eq("handle", handle.toLowerCase()).maybeSingle();
  if (!u) notFound();
  const me = u.id === uid;
  const [posts, { count: followers }, { count: following }, { data: f }, { data: b }] = await Promise.all([
    fetchPosts(supabase, { authorId: u.id }),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", u.id),
    supabase.from("follows").select("followee_id", { count: "exact", head: true }).eq("follower_id", u.id),
    supabase.from("follows").select("followee_id").eq("follower_id", uid).eq("followee_id", u.id).maybeSingle(),
    supabase.from("blocks").select("blocked_id").eq("blocker_id", uid).eq("blocked_id", u.id).maybeSingle(),
  ]);
  return (
    <div className="cols">
      <div className="stackv">
        <section className="card prof">
          <div className="band" />
          <div className="pb">
            <Avatar u={u} size="lg" link={false} />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <h1 style={{ margin: 0 }}>{u.name}</h1>
                <span className="mute">@{u.handle}{u.since ? ` · living with fibro since ${u.since}` : ""}{u.role !== "member" ? " · peer moderator" : ""}</span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {me ? <Link className="btn ghost" href="/account">Edit profile</Link> : (
                  <>
                    <form action={toggleFollow.bind(null, u.id)}><button className={`btn${f ? " line" : ""}`}>{f ? "Following" : "Follow"}</button></form>
                    {!b ? <form action={startConversation.bind(null, u.id)}><button className="btn ghost">Message</button></form> : null}
                    <form action={toggleBlock.bind(null, u.id)}>{b ? <button className="btn line">Unblock</button> : <ConfirmSubmit confirm="Tap again to block" className="btn line">Block</ConfirmSubmit>}</form>
                  </>
                )}
              </div>
            </div>
            {u.bio ? <p style={{ margin: 0 }}>{u.bio}</p> : null}
            {u.tags?.length ? <div className="chips">{u.tags.map((t: string) => <span key={t} className="tag">{t}</span>)}</div> : null}
            <div className="stats">
              <span><b>{posts.length}</b> posts</span><span><b>{followers ?? 0}</b> followers</span><span><b>{following ?? 0}</b> following</span>
              {u.show_streak && u.streak > 0 ? <span><b>{u.streak}</b> day streak</span> : null}
            </div>
          </div>
        </section>
        {posts.length ? posts.map((p) => <PostCard key={p.id} p={p} me={uid} low={settings.low_energy} />) : <div className="card empty mute">No posts yet.</div>}
      </div>
      <Rail sb={supabase} uid={uid} />
    </div>
  );
}
