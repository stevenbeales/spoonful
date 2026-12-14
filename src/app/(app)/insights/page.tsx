import Link from "next/link";
import { getSession } from "@/lib/session";
import { todayLocal } from "@/lib/today";
import { loadInsights } from "@/lib/insights";
import { f1 } from "@/lib/trackers/defs";
import { fmt, parseYmd } from "@/lib/dates";
import { BarChart, LineChart } from "@/components/charts";

export const metadata = { title: "Insights" };
const num = (x: unknown) => (x === "" || x == null || isNaN(Number(x)) ? null : Number(x));

function Delta({ now, prev, goodUp }: { now: number | null; prev: number | null; goodUp: boolean }) {
  if (now == null || prev == null) return null;
  const d = now - prev;
  if (Math.abs(d) < 0.05) return <span className="mute">no change</span>;
  const good = goodUp ? d > 0 : d < 0;
  return <span className={good ? "dn" : "up"}>{d > 0 ? "+" : ""}{f1(d)} vs last week</span>;
}

export default async function Insights() {
  const { supabase, uid, settings } = await getSession();
  if (!settings.consent_collect_at) return <><h1>Insights</h1><p className="err">Health logging is off. <Link href="/account#privacy">Turn it on</Link> to see trends.</p></>;
  const { date } = await todayLocal();
  const i = await loadInsights(supabase, uid, date);
  const [pn, pp] = i.pain;
  const finding = pn == null ? "Log a few check-ins to see your trends"
    : pp == null || Math.abs(pn - pp) < 0.3 ? `Pain held steady this week at ${f1(pn)}`
    : `Pain ${pn < pp ? "eased" : "rose"} ${f1(Math.abs(pn - pp))} points this week`;
  const labels = i.series.map((s) => s.label);
  const tmax = i.triggers[0]?.[1] ?? 1;
  return (
    <>
      <div className="thead">
        <div><h1>{finding}</h1><p className="mute" style={{ margin: 0 }}>Last 30 days of check-ins, flares and ratings.</p></div>
        <Link className="btn" href="/insights/summary">Appointment summary</Link>
      </div>
      <div className="kpis">
        {([["Spoons, 7-day avg", i.spoons, true, ""], ["Pain, 7-day avg", i.pain, false, ""], ["Fatigue, 7-day avg", i.fatigue, false, ""], ["Sleep, 7-day avg", i.sleep, true, " h"]] as const).map(([l, [a, b], up, u]) => (
          <div className="card kpi" key={l}><small className="mute">{l}</small><b>{f1(a)}{a != null ? u : ""}</b><Delta now={a} prev={b} goodUp={up} /></div>
        ))}
      </div>
      <section className="card" style={{ marginTop: 14 }}>
        <h3>Pain, fatigue and brain fog</h3>
        <LineChart labels={labels} series={[
          { label: "Pain", color: "#d9512f", values: i.series.map((s) => num(s.c.pain)) },
          { label: "Fatigue", color: "#5a3283", values: i.series.map((s) => num(s.c.fatigue)) },
          { label: "Fog", color: "#8f7aa8", values: i.series.map((s) => num(s.c.fog)) },
        ]} />
      </section>
      <section className="card" style={{ marginTop: 14 }}>
        <h3>Spoons each day</h3>
        <BarChart labels={labels} values={i.series.map((s) => num(s.c.spoons))} />
      </section>
      <div className="row2" style={{ marginTop: 14 }}>
        <section className="card">
          <h3>Most common flare triggers</h3>
          {i.triggers.length ? <div className="bars">{i.triggers.map(([t, c]) => <div className="bar" key={t}><span>{t}</span><i style={{ width: `${(c / tmax) * 100}%` }} /><b>{c}</b></div>)}</div> : <p className="mute">No triggers logged yet.</p>}
          <Link className="btn ghost sm" href="/track/flare" style={{ marginTop: 10 }}>Open flare diary</Link>
        </section>
        <section className="card">
          <h3>Recent flares</h3>
          {i.flares.length ? i.flares.slice(0, 5).map((f) => <div className="yn" key={f.key}><span>{fmt(parseYmd(f.key), { weekday: "short", month: "short", day: "numeric" })}</span><b>Peak {f.peak}</b></div>) : <p className="mute">No flares logged.</p>}
          <p className="mute sm-t">CFS/FM rating: <b>{i.rating ?? "not set"}</b></p>
        </section>
      </div>
    </>
  );
}
