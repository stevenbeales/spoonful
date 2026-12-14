import Link from "next/link";
import { getSession } from "@/lib/session";
import { toggleMembership } from "@/app/actions/social";

export const metadata = { title: "Groups" };

export default async function Groups() {
  const { supabase, uid } = await getSession();
  const [{ data: groups }, { data: mine }] = await Promise.all([
    supabase.from("groups").select("id,slug,name,description,member_count").order("name"),
    supabase.from("group_members").select("group_id").eq("user_id", uid),
  ]);
  const joined = new Set((mine ?? []).map((m) => m.group_id));
  return (
    <>
      <div className="thead"><div><h1>Groups</h1><p className="mute" style={{ margin: 0 }}>Smaller rooms with peer moderators. Join as many as feel useful.</p></div></div>
      <div className="tiles">
        {(groups ?? []).map((g) => (
          <div className="card tile" key={g.id}>
            <Link href={`/groups/${g.slug}`} style={{ textDecoration: "none" }}><b style={{ fontSize: 18 }}>{g.name}</b></Link>
            <span className="mute">{g.description}</span>
            <small className="mute">{g.member_count.toLocaleString()} members</small>
            <div style={{ display: "flex", gap: 8 }}>
              <Link className="btn ghost sm" href={`/groups/${g.slug}`}>Open</Link>
              <form action={toggleMembership.bind(null, g.id)}><button className={`btn sm${joined.has(g.id) ? " line" : ""}`}>{joined.has(g.id) ? "Joined" : "Join"}</button></form>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
