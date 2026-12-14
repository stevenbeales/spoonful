import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Landing({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/home");
  const { deleted } = await searchParams;
  const features: [string, string][] = [
    ["Check in with one tap", "Log your spoons, pain, fatigue and fog in under a minute. See your patterns over weeks, not just bad days."],
    ["Pace with proven tools", "Envelope logs, symptom charts, a mood chart, targets and relapse plans, adapted from well-known pacing workbooks."],
    ["Find your people", "Groups for the newly diagnosed, flare days, sleep, work and caregivers, with peer moderators and kind rules."],
    ["Bring data to appointments", "A 14-day summary you can copy into a patient portal or print for your next visit."],
    ["Private by design", "Health logs are encrypted and visible only to you. Sharing a summary is a separate choice, every time."],
    ["Gentle on low days", "Large text, a low-energy mode, content notes and meetups you can leave early."],
  ];
  return (
    <div className="land">
      <header className="wrap" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 22px" }}>
        <b style={{ fontSize: 24 }}>Spoonful</b>
        <Link className="btn" href="/login">Sign in</Link>
      </header>
      <section className="wrap" style={{ padding: "56px 22px 72px", display: "grid", gap: 18, maxWidth: 900 }}>
        {deleted ? <p className="nudge" style={{ color: "var(--ink)" }}>Your account and all its data have been deleted.</p> : null}
        <h1 style={{ fontSize: "clamp(36px,6vw,60px)" }}>A gentler social network for life with fibromyalgia.</h1>
        <p style={{ fontSize: 19, opacity: 0.9, margin: 0, maxWidth: 640 }}>Track your energy and symptoms, learn to pace, and talk with people who get it, on the days you have spoons for it.</p>
        <div><Link className="btn" href="/login" style={{ fontSize: 18, minHeight: 52, padding: "0 26px" }}>Join free</Link></div>
      </section>
      <section style={{ background: "var(--bg)", color: "var(--ink)", padding: "48px 0" }}>
        <div className="wrap" style={{ padding: "0 22px" }}>
          <div className="tiles">{features.map(([t, d]) => <div className="card tile" key={t}><b style={{ fontSize: 18 }}>{t}</b><span className="mute">{d}</span></div>)}</div>
          <p className="mute sm-t" style={{ marginTop: 24 }}>Spoonful is peer support, not medical advice. <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link></p>
        </div>
      </section>
    </div>
  );
}
