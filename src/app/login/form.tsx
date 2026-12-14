"use client";
import { useActionState } from "react";
import { sendMagicLink, type LoginState } from "@/app/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [s, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, null);
  if (s?.sent) return <p role="status">Check <b>{s.sent}</b> for a sign-in link. It works once and expires in an hour. You can close this tab.</p>;
  return (
    <form action={action} className="stackv">
      <input type="hidden" name="next" value={next} />
      <label className="f">Email<input className="in" type="email" name="email" required autoComplete="email" placeholder="you@example.com" /></label>
      {s?.error ? <p className="err" role="alert">{s.error}</p> : null}
      <button className="btn" disabled={pending}>{pending ? "Sending…" : "Email me a sign-in link"}</button>
      <small className="mute">No password needed. New here? The same link creates your account.</small>
    </form>
  );
}
