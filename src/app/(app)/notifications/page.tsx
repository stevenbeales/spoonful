import Link from "next/link";
import { getSession } from "@/lib/session";
import { markAllRead } from "@/app/actions/social";
import { ago } from "@/lib/dates";
import { Avatar } from "@/components/avatar";

export const metadata = { title: "Notifications" };
type N = { id: string; kind: string; post_id: string | null; conversation_id: string | null; body: string | null; read_at: string | null; created_at: string; actor: { handle: string; name: string; hue: number } | null };

const TEXT: Record<string, string> = { reaction: "reacted to your post", comment: "replied to your post", follow: "started following you", message: "sent you a message", event: "posted a new meetup", system: "" };

export default async function Notifications() {
  const { supabase, uid } = await getSession();
  const { data } = await supabase.from("notifications").select("id,kind,post_id,conversation_id,body,read_at,created_at,actor:profiles!notifications_actor_id_fkey(handle,name,hue)").eq("user_id", uid).order("created_at", { ascending: false }).limit(60);
  const list = (data as unknown as N[]) ?? [];
  const href = (n: N) => n.kind === "message" && n.conversation_id ? `/messages/${n.conversation_id}` : n.kind === "follow" && n.actor ? `/u/${n.actor.handle}` : n.kind === "event" ? "/events" : "/profile";
  return (
    <>
      <div className="thead"><h1>Notifications</h1><form action={markAllRead}><button className="btn ghost sm">Mark all read</button></form></div>
      <section className="card">
        {list.length ? list.map((n) => (
          <Link key={n.id} className={`nt${n.read_at ? "" : " un"}`} href={href(n)} style={{ textDecoration: "none" }}>
            <Avatar u={n.actor} size="s" link={false} />
            <span style={{ flex: 1 }}><b>{n.actor?.name ?? "Spoonful"}</b> {n.body ?? TEXT[n.kind]}</span>
            <span className="mute sm-t">{ago(n.created_at)}</span>
          </Link>
        )) : <p className="mute">You&apos;re all caught up.</p>}
      </section>
    </>
  );
}
