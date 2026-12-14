import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { todayLocal } from "@/lib/today";
import { isTracker, periodKey, periodLabel, shiftPeriod, TRACKERS, validKey } from "@/lib/trackers/defs";
import { getEntry, listEntries } from "@/lib/trackers/store";
import { deleteEntry, newMultiEntry } from "@/app/actions/trackers";
import { parseYmd } from "@/lib/dates";
import { BILLING_ENFORCED } from "@/lib/env";
import { TrackerEditor } from "@/components/trackers/editor";
import { TrackerBody } from "@/components/trackers/bodies";
import { ShareSummary } from "@/components/share";
import { ConfirmSubmit } from "@/components/confirm";
import { Icon } from "@/components/icon";

export async function generateMetadata({ params }: { params: Promise<{ tracker: string }> }) {
  const { tracker } = await params;
  return { title: isTracker(tracker) ? TRACKERS[tracker].name : "Tracker" };
}

export default async function TrackerPage({ params, searchParams }: {
  params: Promise<{ tracker: string }>;
  searchParams: Promise<{ d?: string; id?: string; error?: string }>;
}) {
  const { tracker } = await params;
  const sp = await searchParams;
  if (!isTracker(tracker)) notFound();
  const t = TRACKERS[tracker];
  const { supabase, uid, settings, plan } = await getSession();
  const { ymd: today, date } = await todayLocal();

  const header = (nav?: React.ReactNode, share?: React.ReactNode) => (
    <div className="thead">
      <div>
        <Link href="/track" className="mute" style={{ textDecoration: "none" }}>← Trackers</Link>
        <h1>{t.name}</h1>
        <p className="mute" style={{ margin: 0 }}>{t.desc}</p>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>{nav}{share}</div>
    </div>
  );

  if (!settings.consent_collect_at) {
    return <>{header()}<section className="card stackv"><h3>Health logging is off</h3><p style={{ margin: 0 }}>Spoonful only stores health logs with your permission. Turn on &ldquo;Store my health logs&rdquo; in Account to start this tracker.</p><Link className="btn" href="/account#privacy" style={{ justifySelf: "start" }}>Open privacy settings</Link></section></>;
  }
  if (BILLING_ENFORCED && t.plus && plan === "free") {
    return <>{header()}<section className="card stackv"><h3>Part of Spoonful Plus</h3><p style={{ margin: 0 }}>The daily check-in, flare diary and rating scale are free. Plus unlocks this tracker and the full pacing plan.</p><Link className="btn" href="/plans" style={{ justifySelf: "start" }}>See plans</Link></section></>;
  }

  let key: string;
  let tabs: React.ReactNode = null;
  if (t.per === "multi") {
    const all = await listEntries(supabase, uid, tracker);
    const newForm = (label: string) => (
      <form action={newMultiEntry.bind(null, tracker, undefined)}><button className="btn sm">{label}</button></form>
    );
    if (!all.length) {
      return <>{header()}{sp.error ? <p className="err">{sp.error}</p> : null}<section className="card empty stackv"><p className="mute">No {t.label}s yet.</p><div>{newForm(`Start a ${t.label}`)}</div></section></>;
    }
    key = sp.id && all.some((e) => e.key === sp.id) ? sp.id : all[all.length - 1].key;
    tabs = (
      <div className="tabs">
        {all.map((e) => <Link key={e.key} href={`/track/${tracker}?id=${e.key}`} className={e.key === key ? "on" : ""}>{t.title!(e.data)}</Link>)}
        {newForm(`+ New ${t.label}`)}
      </div>
    );
  } else if (t.per === "single") {
    key = "main";
  } else {
    key = periodKey(t.per, sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? parseYmd(sp.d) : date);
    if (!validKey(t, key)) notFound();
  }

  const [data, rating, { data: gm }] = await Promise.all([
    getEntry(supabase, uid, tracker, key),
    tracker === "envprofile" ? getEntry(supabase, uid, "rating", "main") : Promise.resolve(null),
    supabase.from("group_members").select("group:groups(id,name)").eq("user_id", uid),
  ]);
  const groups = (gm ?? []).map((g) => g.group as unknown as { id: string; name: string }).filter(Boolean);
  const nowKey = t.per === "single" || t.per === "multi" ? key : periodKey(t.per, date);
  const nav = t.per === "single" || t.per === "multi" ? null : (
    <div className="pnav">
      <Link className="icb" href={`/track/${tracker}?d=${shiftPeriod(t.per, key, -1)}`} aria-label="Previous"><Icon name="left" /></Link>
      <b>{periodLabel(t.per, key)}</b>
      {key < nowKey ? <Link className="icb" href={`/track/${tracker}?d=${shiftPeriod(t.per, key, 1)}`} aria-label="Next"><Icon name="right" /></Link> : <span className="icb" aria-hidden="true" />}
      {key !== nowKey ? <Link className="btn ghost sm" href={`/track/${tracker}`}>Today</Link> : null}
    </div>
  );
  const share = t.card ? <ShareSummary tracker={tracker} periodKey={key} groups={groups} defaultAudience={settings.default_audience} canShare={!!settings.consent_share_at} /> : null;

  return (
    <>
      {header(nav, share)}
      {tabs}
      <TrackerEditor key={`${tracker}:${key}`} tracker={tracker} periodKey={key} initial={data ?? t.init()}>
        <TrackerBody tracker={tracker} periodKey={key} today={today} ratingCur={rating?.cur ?? null} />
      </TrackerEditor>
      {t.per === "multi" ? (
        <form action={deleteEntry.bind(null, tracker, key)} style={{ marginTop: 14 }}>
          <ConfirmSubmit confirm={`Tap again to delete this ${t.label} for good`}>Delete this {t.label}</ConfirmSubmit>
        </form>
      ) : null}
      <p className="src">{t.campbell ? "Adapted from forms in The Patient's Guide to Chronic Fatigue Syndrome and Fibromyalgia by Bruce Campbell (2006). " : ""}Entries are encrypted and save automatically.</p>
    </>
  );
}
