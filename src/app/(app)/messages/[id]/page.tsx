import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { listConversations } from "../data";
import { ConvList } from "../list";
import { Thread } from "./thread";

export default async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, uid } = await getSession();
  const convs = await listConversations(supabase, uid);
  const c = convs.find((x) => x.id === id);
  if (!c) notFound();
  const { data: msgs } = await supabase.from("messages").select("id,sender_id,body,created_at").eq("conversation_id", id).order("created_at").limit(300);
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>Messages</h1>
      <section className="card msgs inmsg">
        <ConvList convs={convs} active={id} />
        <div className="thread">
          <div className="rowi" style={{ padding: 12, borderBottom: "1px solid var(--line)" }}>
            <Link className="icb" href="/messages" aria-label="Back"><Icon name="left" /></Link>
            <Avatar u={c.other} size="s" />
            <b>{c.other?.name ?? "Member"}</b>
          </div>
          <Thread id={id} me={uid} initial={msgs ?? []} otherName={c.other?.name ?? "Member"} />
        </div>
      </section>
    </>
  );
}
