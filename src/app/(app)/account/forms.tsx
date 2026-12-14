"use client";
import { useActionState } from "react";
import { saveProfile, saveSettings } from "@/app/actions/account";
import type { ActionState } from "@/app/actions/social";
import type { Profile, Settings } from "@/lib/types";

function Status({ s }: { s: ActionState }) {
  if (!s) return null;
  return s.error ? <p className="err" role="alert">{s.error}</p> : <p className="mute" role="status">Saved.</p>;
}

export function ProfileForm({ p }: { p: Profile }) {
  const [s, action, pending] = useActionState(saveProfile, null);
  return (
    <form action={action} className="card sec">
      <h3>Profile</h3>
      <div className="row2">
        <label className="f">Name<input className="in" name="name" defaultValue={p.name} required maxLength={80} /></label>
        <label className="f">Handle<input className="in" name="handle" defaultValue={p.handle} required pattern="[a-z0-9_]{3,30}" /></label>
      </div>
      <label className="f">Bio<textarea className="in" name="bio" rows={2} defaultValue={p.bio} maxLength={400} /></label>
      <div className="row2">
        <label className="f">Living with fibro since<input className="in" name="since" defaultValue={p.since} maxLength={20} /></label>
        <label className="f">Interests <span className="mute" style={{ fontWeight: 400 }}>comma-separated</span><input className="in" name="tags" defaultValue={p.tags.join(", ")} /></label>
      </div>
      <Status s={s} />
      <button className="btn" disabled={pending} style={{ justifySelf: "start" }}>Save profile</button>
    </form>
  );
}

export function SettingsForm({ p, st }: { p: Profile; st: Settings }) {
  const [s, action, pending] = useActionState(saveSettings, null);
  const ck = (name: string, on: boolean, label: React.ReactNode) => (
    <label className="ck"><input type="checkbox" name={name} defaultChecked={on} /> <span>{label}</span></label>
  );
  return (
    <form action={action} className="stackv">
      <section className="card sec" id="privacy">
        <h3>Privacy and consent</h3>
        {ck("consent_collect", !!st.consent_collect_at, <><b>Store my health logs.</b> Check-ins, flare diaries and other trackers are encrypted and visible only to you.</>)}
        {ck("consent_share", !!st.consent_share_at, <><b>Let me share log summaries in posts.</b> Separate from storing them. Nothing is shared unless you post it.</>)}
        <label className="f">Default audience for new posts
          <select className="in" name="default_audience" defaultValue={st.default_audience}>
            <option value="everyone">Everyone on Spoonful</option><option value="followers">Followers only</option><option value="private">Only me</option>
          </select>
        </label>
        <label className="f">Who can message you
          <select className="in" name="dm_policy" defaultValue={p.dm_policy}>
            <option value="everyone">Everyone</option><option value="followers">People I follow</option><option value="nobody">Nobody</option>
          </select>
        </label>
        {ck("show_streak", p.show_streak, "Show my logging streak on my profile")}
      </section>
      <section className="card sec">
        <h3>Comfort and accessibility</h3>
        {ck("large_text", st.large_text, "Larger text")}
        {ck("low_energy", st.low_energy, "Low-energy mode: shorter posts, no side panels")}
      </section>
      <section className="card sec">
        <h3>Email</h3>
        {ck("email_digest", st.email_digest, "Weekly digest of activity in my groups")}
        {ck("checkin_reminder", st.checkin_reminder, "Gentle evening reminder to check in (never includes health details)")}
      </section>
      <Status s={s} />
      <button className="btn" disabled={pending} style={{ justifySelf: "start" }}>Save settings</button>
    </form>
  );
}
