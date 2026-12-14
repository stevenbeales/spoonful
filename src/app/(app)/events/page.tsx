import Link from "next/link";
import { getSession } from "@/lib/session";
import { toggleRsvp } from "@/app/actions/social";
import { newMultiEntry } from "@/app/actions/trackers";
import { todayLocal } from "@/lib/today";
import { hoursAgoISO } from "@/lib/dates";

export const metadata = { title: "Meetups" };

export default async function Events() {
  const { supabase, uid, profile } = await getSession();
  const since = hoursAgoISO(3);
  const { data } = await supabase.from("events")
    .select("id,title,description,format,starts_at,join_url,host:profiles!events_host_id_fkey(handle,name),event_rsvps(user_id)")
    .gte("starts_at", since).order("starts_at");
  const events = (data ?? []) as unknown as { id: string; title: string; description: string; format: string; starts_at: string; join_url: string | null; host: { handle: string; name: string } | null; event_rsvps: { user_id: string }[] }[];
  const { tz } = await todayLocal();
  return (
    <>
      <div className="thead">
        <div><h1>Meetups</h1><p className="mute" style={{ margin: 0 }}>Virtual, low-pressure, and fine to leave early. Plan your energy around them.</p></div>
        {profile.role !== "member" ? <Link className="btn" href="/admin#events">Schedule a meetup</Link> : null}
      </div>
      <div className="stackv">
        {events.length ? events.map((e) => {
          const d = new Date(e.starts_at);
          const going = e.event_rsvps.some((r) => r.user_id === uid);
          return (
            <section className="card ev" key={e.id}>
              <div className="date">{d.toLocaleDateString("en-US", { month: "short", timeZone: tz })}<b>{d.toLocaleDateString("en-US", { day: "numeric", timeZone: tz })}</b></div>
              <div className="stackv" style={{ gap: 6 }}>
                <b style={{ fontSize: 18 }}>{e.title}</b>
                <span className="mute">
                  <time dateTime={e.starts_at}>{d.toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: tz })}</time> · {e.format}
                  {e.host ? <> · hosted by <Link href={`/u/${e.host.handle}`}>{e.host.name}</Link></> : null}
                </span>
                <span>{e.description}</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <form action={toggleRsvp.bind(null, e.id)}><button className={`btn sm${going ? " line" : ""}`}>{going ? "Going ✓" : "RSVP"}</button></form>
                  <form action={newMultiEntry.bind(null, "special", { event: e.title, date: new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d) })}><button className="btn ghost sm">Plan my energy</button></form>
                  {going && e.join_url ? <a className="btn ghost sm" href={e.join_url} target="_blank" rel="noopener noreferrer">Join link</a> : null}
                  <span className="mute sm-t">{e.event_rsvps.length} going</span>
                </div>
              </div>
            </section>
          );
        }) : <div className="card empty mute">No meetups scheduled yet. Moderators can add them.</div>}
      </div>
    </>
  );
}
