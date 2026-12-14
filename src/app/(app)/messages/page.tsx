import { getSession } from "@/lib/session";
import { listConversations } from "./data";
import { ConvList } from "./list";

export const metadata = { title: "Messages" };

export default async function Messages({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase, uid } = await getSession();
  const { error } = await searchParams;
  const convs = await listConversations(supabase, uid);
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>Messages</h1>
      {error ? <p className="err" role="alert">{error}</p> : null}
      <section className="card msgs">
        <ConvList convs={convs} />
        <div className="thread"><div className="tbody" style={{ justifyContent: "center", alignItems: "center" }}><p className="mute">Choose a conversation.</p></div></div>
      </section>
    </>
  );
}
