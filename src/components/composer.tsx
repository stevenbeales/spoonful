"use client";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { createPost, type ActionState } from "@/app/actions/social";
import { SummaryCard } from "@/components/card";
import type { Card } from "@/lib/types";

type Props = {
  groups: { id: string; name: string }[];
  defaultAudience: string;
  groupId?: string;
  share?: { tracker: string; key: string; card: Card | null };
  canShare?: boolean;
  trigger: (open: () => void) => ReactNode;
};

export function Composer({ groups, defaultAudience, groupId, share, canShare = true, trigger }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const r = await createPost(prev, fd);
    if (r?.ok) { formRef.current?.reset(); setOpen(false); }
    return r;
  }, null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      {trigger(() => setOpen(true))}
      <dialog ref={ref} className="mf" aria-label="New post" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <form action={action} ref={formRef} className="stackv">
          <h2>{share ? "Share a summary" : "New post"}</h2>
          {share && !canShare ? (
            <p className="err">Sharing summaries is off. Turn it on in <a href="/account#privacy">Account</a> first; your logs stay private until you do.</p>
          ) : null}
          <textarea className="in" name="body" rows={5} required maxLength={5000} placeholder="How are you doing today? Share as much or as little as you like." />
          {share ? <><SummaryCard card={share.card} /><input type="hidden" name="share_tracker" value={share.tracker} /><input type="hidden" name="share_key" value={share.key} /></> : null}
          <div className="row2">
            <label className="f">Post to
              <select className="in" name="group_id" defaultValue={groupId ?? ""}>
                <option value="">My feed</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <label className="f">Who can see it
              <select className="in" name="audience" defaultValue={defaultAudience}>
                <option value="everyone">Everyone on Spoonful</option>
                <option value="followers">Followers only</option>
                <option value="private">Only me (journal)</option>
              </select>
            </label>
          </div>
          <label className="f">Content note <span className="mute" style={{ fontWeight: 400 }}>optional — hides the post until tapped</span>
            <input className="in" name="content_note" maxLength={80} placeholder="e.g. flare, mental health, medication" />
          </label>
          {state?.error ? <p className="err" role="alert">{state.error}</p> : null}
          <div className="mact">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn" disabled={pending}>{pending ? "Posting…" : "Post"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function ComposeButton(props: Omit<Props, "trigger"> & { label?: string; className?: string }) {
  return <Composer {...props} trigger={(open) => <button type="button" className={props.className ?? "btn sm"} onClick={open}>{props.label ?? "New post"}</button>} />;
}

export function ComposeBar(props: Omit<Props, "trigger"> & { initials: string; hue: number }) {
  return (
    <Composer {...props} trigger={(open) => (
      <button type="button" className="card compose" onClick={open} style={{ width: "100%", textAlign: "left" }}>
        <span className="av" style={{ ["--h" as string]: props.hue }} aria-hidden="true">{props.initials}</span>
        <span className="fake">Share how you&apos;re doing…</span>
      </button>
    )} />
  );
}
