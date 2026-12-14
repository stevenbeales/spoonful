import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Avatar } from "@/components/avatar";
import { toggleFollow, toggleMembership } from "@/app/actions/social";
import { todayLocal } from "@/lib/today";

export async function Rail({ sb, uid }: { sb: SupabaseClient; uid: string }) {
  const [{ data: events }, { data: groups }, { data: mine }, { data: following }, { data: people }] = await Promise.all([
    sb.from("events").select("id,title,starts_at,format").gte("starts_at", new Date().toISOString()).order("starts_at").limit(2),
    sb.from("groups").select("id,slug,name,member_count").order("member_count", { ascending: false }),
    sb.from("group_members").select("group_id").eq("user_id", uid),
    sb.from("follows").select("followee_id").eq("follower_id", uid),
    sb.from("profiles").select("id,handle,name,hue").neq("id", uid).order("created_at", { ascending: false }).limit(20),
  ]);
  const { tz } = await todayLocal();
  const joined = new Set((mine ?? []).map((m) => m.group_id));
  const fol = new Set((following ?? []).map((f) => f.followee_id));
  const gs = (groups ?? []).filter((g) => !joined.has(g.id)).slice(0, 3);
  const who = (people ?? []).filter((p) => !fol.has(p.id)).slice(0, 3);
  return (
    <aside className="rail">
      <section className="card">
        <h3>Upcoming meetups</h3>
        {(events ?? []).length ? events!.map((e) => (
          <div key={e.id} style={{ padding: "6px 0" }}>
            <b>{e.title}</b>
            <div className="mute sm-t">{new Date(e.starts_at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: tz })} · {e.format}</div>
          </div>
        )) : <p className="mute">No meetups scheduled yet.</p>}
        <Link className="btn ghost sm" href="/events" style={{ marginTop: 6 }}>All meetups</Link>
      </section>
      {gs.length ? (
        <section className="card">
          <h3>Groups for you</h3>
          {gs.map((g) => (
            <div key={g.id} className="rowi">
              <Link href={`/groups/${g.slug}`} style={{ flex: 1, textDecoration: "none" }}><b>{g.name}</b><div className="mute sm-t">{g.member_count.toLocaleString()} members</div></Link>
              <form action={toggleMembership.bind(null, g.id)}><button className="btn ghost sm">Join</button></form>
            </div>
          ))}
        </section>
      ) : null}
      {who.length ? (
        <section className="card">
          <h3>People to follow</h3>
          {who.map((u) => (
            <div key={u.id} className="rowi">
              <Avatar u={u} size="s" />
              <Link href={`/u/${u.handle}`} style={{ flex: 1, textDecoration: "none" }}><b>{u.name}</b><div className="mute sm-t">@{u.handle}</div></Link>
              <form action={toggleFollow.bind(null, u.id)}><button className="btn ghost sm">Follow</button></form>
            </div>
          ))}
        </section>
      ) : null}
      <p className="mute sm-t">Spoonful is peer support, not medical advice. Talk with your clinician before changing treatment.</p>
    </aside>
  );
}
