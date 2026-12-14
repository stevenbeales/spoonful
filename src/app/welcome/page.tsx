import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { completeOnboarding } from "@/app/actions/account";

export const metadata = { title: "Welcome" };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase, profile, settings } = await getSession({ allowNoConsent: true });
  if (settings.onboarded_at) redirect("/home");
  const { error } = await searchParams;
  const { data: groups } = await supabase.from("groups").select("id,name,description").order("member_count", { ascending: false });
  return (
    <div className="auth">
      <form action={completeOnboarding} className="card" style={{ width: "min(640px,100%)" }}>
        <h1 style={{ fontSize: 32 }}>Welcome to Spoonful</h1>
        <p className="mute" style={{ margin: 0 }}>A few choices before you start. You can change all of them later in Account.</p>
        <label className="f">What should we call you?<input className="in" name="name" defaultValue={profile.name} maxLength={80} required /></label>
        <fieldset className="stackv" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><b>Your health data</b></legend>
          <label className="ck"><input type="checkbox" name="consent_collect" defaultChecked /> <span><b>Store my health logs.</b> Check-ins, flare diaries and pacing plans are encrypted and only you can see them.</span></label>
          <label className="ck"><input type="checkbox" name="consent_share" /> <span><b>Let me share log summaries in posts.</b> A separate choice. Nothing is shared unless you post it yourself.</span></label>
          <small className="mute">We never sell health data and never use ad trackers. See the <Link href="/privacy" target="_blank">privacy policy</Link>.</small>
        </fieldset>
        <fieldset className="stackv" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><b>Join a few groups</b></legend>
          {(groups ?? []).map((g) => (
            <label key={g.id} className="ck"><input type="checkbox" name="groups" value={g.id} /> <span><b>{g.name}</b> <span className="mute">— {g.description}</span></span></label>
          ))}
        </fieldset>
        <label className="ck"><input type="checkbox" name="terms" required /> <span>I agree to the <Link href="/terms" target="_blank">terms</Link> and community guidelines, and I understand Spoonful is peer support, not medical advice.</span></label>
        {error ? <p className="err">Please agree to the terms to continue.</p> : null}
        <button className="btn">Start using Spoonful</button>
      </form>
    </div>
  );
}
