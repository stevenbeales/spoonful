import Link from "next/link";
import { Avatar } from "@/components/avatar";
import type { Conv } from "./data";

export function ConvList({ convs, active }: { convs: Conv[]; active?: string }) {
  return (
    <div className="clist">
      {convs.length ? convs.map((c) => (
        <Link key={c.id} className={`citem${c.id === active ? " on" : ""}`} href={`/messages/${c.id}`}>
          <Avatar u={c.other} size="s" link={false} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{c.other?.name ?? "Member"}</b>{c.last_message_at > c.last_read_at && c.id !== active ? <> <span className="badge">new</span></> : null}
            <div className="mute sm-t" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.last}</div>
          </div>
        </Link>
      )) : <p className="mute" style={{ padding: 14 }}>No conversations yet. Start one from someone&apos;s profile.</p>}
    </div>
  );
}
