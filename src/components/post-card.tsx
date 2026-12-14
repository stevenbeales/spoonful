import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { SummaryCard } from "@/components/card";
import { Icon } from "@/components/icon";
import { ConfirmSubmit } from "@/components/confirm";
import { addComment, deletePost, report, toggleReaction } from "@/app/actions/social";
import { ago } from "@/lib/dates";
import type { PostRow } from "@/lib/types";

const RX = [["hug", "Gentle hug", "heart"], ["metoo", "Me too", "hand"], ["spoon", "Sending spoons", "spoon"]] as const;

export function PostCard({ p, me, low }: { p: PostRow; me: string; low?: boolean }) {
  const mine = p.author_id === me;
  const body = (
    <>
      <div className="txt" style={{ whiteSpace: "pre-wrap" }}>{p.body}</div>
      <SummaryCard card={p.card} />
    </>
  );
  const long = low && p.body.length > 220;
  return (
    <article className="card post">
      <header className="ph">
        <Avatar u={p.author} />
        <div>
          {p.author ? <Link className="nm" href={`/u/${p.author.handle}`}>{p.author.name}</Link> : <b>Member</b>}{" "}
          <span className="mute sm-t">
            @{p.author?.handle} · {ago(p.created_at)}
            {p.audience === "private" ? " · only you" : p.audience === "followers" ? " · followers" : ""}
            {p.hidden ? " · held for review" : ""}
          </span>
          {p.group ? <div><Link className="tag" href={`/groups/${p.group.slug}`}>{p.group.name}</Link></div> : null}
        </div>
        {mine ? (
          <form action={deletePost.bind(null, p.id)}><ConfirmSubmit className="btn line sm" confirm="Delete?"><Icon name="trash" size={16} /> <span className="sr">Delete</span></ConfirmSubmit></form>
        ) : (
          <details className="menu">
            <summary className="icb" aria-label="Report post"><Icon name="flag" size={18} /></summary>
            <form action={report} className="card menu-pop">
              <input type="hidden" name="post_id" value={p.id} />
              <b>Report this post</b>
              <small className="mute">Peer moderators review reports within a day. The author isn&apos;t told who reported it.</small>
              {["Harassment or unkind", "Selling or spam", "Unsafe medical claims", "Something else"].map((r) => (
                <button key={r} className="btn ghost sm" name="reason" value={r}>{r}</button>
              ))}
            </form>
          </details>
        )}
      </header>
      {p.content_note ? (
        <details className="cw"><summary>Content note: {p.content_note}. Tap to show.</summary><div className="stackv" style={{ paddingTop: 10 }}>{body}</div></details>
      ) : long ? (
        <details><summary className="txt">{p.body.slice(0, 200)}… <b>Read more</b></summary>{body}</details>
      ) : body}
      <footer className="rx">
        {RX.map(([k, l, i]) => {
          const n = p.reactions.filter((r) => r.kind === k).length;
          const on = p.reactions.some((r) => r.kind === k && r.user_id === me);
          return (
            <form key={k} action={toggleReaction.bind(null, p.id, k)}>
              <button className={`rb${on ? " on" : ""}`} aria-pressed={on}><Icon name={i} size={17} /> {l}{n ? ` · ${n}` : ""}</button>
            </form>
          );
        })}
      </footer>
      {p.audience !== "private" ? (
        <details className="cms" open={p.comments.length > 0 && p.comments.length <= 2}>
          <summary className="rb"><Icon name="msg" size={17} /> {p.comments.length ? `${p.comments.length} ${p.comments.length === 1 ? "reply" : "replies"}` : "Reply"}</summary>
          {p.comments.map((c) => (
            <div className="cm" key={c.id}>
              <Avatar u={c.author} size="s" />
              <div><b>{c.author?.name ?? "Member"}</b> <span className="mute sm-t">{ago(c.created_at)}</span><div className="txt">{c.body}</div></div>
            </div>
          ))}
          <form className="cf" action={addComment.bind(null, p.id)}>
            <input className="in" name="body" placeholder="Write a kind reply" aria-label="Reply" required maxLength={2000} />
            <button className="btn sm">Reply</button>
          </form>
        </details>
      ) : null}
    </article>
  );
}
