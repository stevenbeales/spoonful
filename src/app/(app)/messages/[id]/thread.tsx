"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { markConversationRead, sendMessage } from "@/app/actions/social";

type M = { id: string; sender_id: string; body: string; created_at: string };

export function Thread({ id, me, initial, otherName }: { id: string; me: string; initial: M[]; otherName: string }) {
  const [msgs, setMsgs] = useState<M[]>(initial);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sb = createClient();
    const ch = sb.channel(`conv:${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as M;
        setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.sender_id !== me) void markConversationRead(id);
      })
      .subscribe();
    void markConversationRead(id);
    return () => { void sb.removeChannel(ch); };
  }, [id, me]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [msgs]);

  return (
    <>
      <div className="tbody" ref={box} aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={`bub${m.sender_id === me ? " me" : ""}`}>
            {m.body}
            <div style={{ fontSize: 11, opacity: 0.7 }}>{new Date(m.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
          </div>
        ))}
      </div>
      {err ? <p className="err" style={{ margin: "0 12px" }}>{err}</p> : null}
      <form className="tform" onSubmit={async (e) => {
        e.preventDefault();
        const body = text.trim();
        if (!body) return;
        setText("");
        const res = await sendMessage(id, body);
        if ("error" in res && res.error) { setErr(res.error); setText(body); return; }
        setErr("");
        if ("message" in res && res.message) {
          const m = res.message;
          setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        }
      }}>
        <input className="in" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${otherName.split(" ")[0]}`} aria-label="Message" maxLength={4000} autoComplete="off" />
        <button className="btn">Send</button>
      </form>
    </>
  );
}
