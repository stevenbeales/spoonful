"use client";
import { createEvent } from "@/app/actions/admin";

export function EventForm() {
  return (
    <form action={createEvent} className="card sec" id="events"
      onSubmit={(e) => { (e.currentTarget.elements.namedItem("tz_offset") as HTMLInputElement).value = String(new Date().getTimezoneOffset()); }}>
      <h3>Schedule a meetup</h3>
      <input type="hidden" name="tz_offset" defaultValue="0" />
      <label className="f">Title<input className="in" name="title" required maxLength={140} /></label>
      <label className="f">Description<textarea className="in" name="description" rows={3} maxLength={2000} /></label>
      <div className="row2">
        <label className="f">Starts (your local time)<input className="in" type="datetime-local" name="starts_at" required /></label>
        <label className="f">Format<input className="in" name="format" defaultValue="Video, captions on" required /></label>
      </div>
      <label className="f">Join link <span className="mute" style={{ fontWeight: 400 }}>https only, shown to people who RSVP</span><input className="in" type="url" name="join_url" placeholder="https://" /></label>
      <button className="btn" style={{ justifySelf: "start" }}>Add meetup</button>
    </form>
  );
}
