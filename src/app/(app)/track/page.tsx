import Link from "next/link";
import { getSession } from "@/lib/session";
import { GROUPS, SOURCE_NOTE, TRACKERS } from "@/lib/trackers/defs";
import { lastUpdated } from "@/lib/trackers/store";
import { ago } from "@/lib/dates";
import { BILLING_ENFORCED } from "@/lib/env";

export const metadata = { title: "Trackers" };

export default async function Track() {
  const { supabase, uid, settings, plan } = await getSession();
  const last = await lastUpdated(supabase, uid);
  return (
    <>
      <div className="thead">
        <div><h1>Trackers</h1><p className="mute" style={{ margin: 0 }}>Daily logs, weekly charts and your pacing plan. Encrypted and private unless you choose to share a summary.</p></div>
        <Link className="btn" href="/track/checkin">Today&apos;s check-in</Link>
      </div>
      {!settings.consent_collect_at ? <p className="err">Health logging is off, so nothing can be saved. <Link href="/account#privacy">Turn it on in Account</Link>.</p> : null}
      {GROUPS.map(([g, ids]) => (
        <section key={g}>
          <h2 style={{ marginTop: 22 }}>{g}</h2>
          <div className="tiles">
            {ids.map((id) => {
              const t = TRACKERS[id];
              const locked = BILLING_ENFORCED && t.plus && plan === "free";
              return (
                <Link key={id} className="card tile" href={`/track/${id}`}>
                  <span className="kind">{t.id === "phq" ? "Every 2 weeks" : t.id === "fpq" ? "Every 4 weeks" : t.per === "multi" ? "Multiple entries" : t.per === "single" ? "One plan" : `Every ${t.per}`}{locked ? " · Plus" : ""}</span>
                  <b style={{ fontSize: 18 }}>{t.name}</b>
                  <span className="mute">{t.desc}</span>
                  <small className="mute">{last[id] ? `Updated ${ago(last[id])}` : "Not started"}</small>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      <p className="src">Most trackers are adapted from forms in <i>The Patient&apos;s Guide to Chronic Fatigue Syndrome and Fibromyalgia</i> by Bruce Campbell (2006).</p>
      <span hidden>{SOURCE_NOTE}</span>
    </>
  );
}
