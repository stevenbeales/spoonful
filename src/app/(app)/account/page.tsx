import Link from "next/link";
import { getSession } from "@/lib/session";
import { deleteAccount, deleteHealthData, signOut } from "@/app/actions/account";
import { ConfirmSubmit } from "@/components/confirm";
import { PLANS } from "@/lib/plans";
import { ProfileForm, SettingsForm } from "./forms";

export const metadata = { title: "Account" };

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string; deleted?: string }> }) {
  const { profile, settings, plan, email } = await getSession();
  const sp = await searchParams;
  return (
    <>
      <h1>Account</h1>
      <div className="stackv" style={{ marginTop: 14, maxWidth: 820 }}>
        <ProfileForm p={profile} />
        <SettingsForm p={profile} st={settings} />
        <section className="card sec">
          <h3>Plan</h3>
          <p style={{ margin: 0 }}>You&apos;re on <b>{PLANS.find((p) => p.id === plan)?.name ?? "Free"}</b>.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className="btn ghost sm" href="/plans">See plans</Link>
            {plan !== "free" ? <form action="/api/stripe/portal" method="post"><button className="btn ghost sm">Manage billing</button></form> : null}
          </div>
        </section>
        <section className="card sec" id="data">
          <h3>Your data</h3>
          <p className="mute" style={{ margin: 0 }}>Signed in as {email}. Download everything Spoonful holds about you, or delete it.</p>
          {sp.deleted === "health" ? <p className="mute" role="status">Your health logs were deleted and logging is turned off.</p> : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="btn ghost sm" href="/api/export">Download my data (JSON)</a>
            <form action={deleteHealthData}><ConfirmSubmit confirm="Tap again to delete all health logs">Delete my health logs</ConfirmSubmit></form>
          </div>
          <details open={sp.error === "confirm"}>
            <summary className="mute" style={{ cursor: "pointer" }}>Delete my account</summary>
            <form action={deleteAccount} className="stackv" style={{ marginTop: 10 }}>
              <p style={{ margin: 0 }}>This permanently deletes your profile, posts, messages and health logs. Type your email to confirm.</p>
              {sp.error === "confirm" ? <p className="err">The email didn&apos;t match.</p> : null}
              <input className="in" name="confirm" type="email" placeholder={email} aria-label="Your email" required />
              <button className="btn" style={{ justifySelf: "start" }}>Delete my account</button>
            </form>
          </details>
        </section>
        <section className="card sec">
          <h3>Community guidelines and help</h3>
          <p style={{ margin: 0 }}>Spoonful is peer support, not medical care. If you&apos;re in crisis or thinking about harming yourself, contact local emergency services (911 in the US) or call or text 988 in the US.</p>
          <p style={{ margin: 0 }}><Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms</Link></p>
        </section>
        <form action={signOut}><button className="btn line">Sign out</button></form>
      </div>
    </>
  );
}
