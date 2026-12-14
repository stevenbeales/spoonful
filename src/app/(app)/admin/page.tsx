import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { resolveReport, setPostHidden } from "@/app/actions/admin";
import { ago } from "@/lib/dates";
import { EventForm } from "./event-form";

export const metadata = { title: "Moderation" };
type Rep = { id: string; reason: string; status: string; created_at: string; post: { id: string; body: string; hidden: boolean; author: { handle: string } | null } | null; reporter: { handle: string } | null };

export default async function Admin() {
  const { supabase, profile } = await getSession();
  if (profile.role === "member") notFound();
  const { data } = await supabase.from("reports")
    .select("id,reason,status,created_at,post:posts(id,body,hidden,author:profiles!posts_author_id_fkey(handle)),reporter:profiles!reports_reporter_id_fkey(handle)")
    .eq("status", "open").order("created_at").limit(100);
  const reports = (data as unknown as Rep[]) ?? [];
  return (
    <>
      <h1>Moderation</h1>
      <p className="mute">Open reports, oldest first. Automated screening also files reports here and holds those posts until you decide.</p>
      <div className="stackv" style={{ maxWidth: 900 }}>
        {reports.length ? reports.map((r) => (
          <section className="card sec" key={r.id}>
            <div className="mute sm-t">{r.reason} · reported by @{r.reporter?.handle ?? "unknown"} · {ago(r.created_at)}</div>
            {r.post ? <blockquote style={{ margin: 0, whiteSpace: "pre-wrap" }}><b>@{r.post.author?.handle}</b>{r.post.hidden ? " (hidden)" : ""}: {r.post.body}</blockquote> : <p className="mute">Post already deleted.</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {r.post ? (
                <form action={async () => { "use server"; await setPostHidden(r.post!.id, !r.post!.hidden); await resolveReport(r.id, "actioned"); }}>
                  <button className="btn sm">{r.post.hidden ? "Approve and show post" : "Hide post"}</button>
                </form>
              ) : null}
              <form action={resolveReport.bind(null, r.id, r.post?.hidden ? "actioned" : "dismissed")}><button className="btn ghost sm">{r.post?.hidden ? "Keep hidden" : "Dismiss report"}</button></form>
            </div>
          </section>
        )) : <div className="card empty mute">No open reports.</div>}
        <EventForm />
      </div>
    </>
  );
}
