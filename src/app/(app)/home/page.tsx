import Link from "next/link";
import { getSession } from "@/lib/session";
import { todayLocal } from "@/lib/today";
import { getEntry } from "@/lib/trackers/store";
import { fetchPosts } from "@/lib/posts";
import { PostCard } from "@/components/post-card";
import { ComposeBar } from "@/components/composer";
import { initials } from "@/components/avatar";
import { Rail } from "@/components/rail";
import { QuickSpoons } from "./spoons";

export const metadata = { title: "Home" };

export default async function Home({ searchParams }: { searchParams: Promise<{ feed?: string }> }) {
  const { supabase, uid, profile, settings } = await getSession();
  const feed = (await searchParams).feed ?? "all";
  const { ymd, date } = await todayLocal();
  const [ci, { data: fol }, { data: gm }] = await Promise.all([
    settings.consent_collect_at ? getEntry(supabase, uid, "checkin", ymd) : Promise.resolve(null),
    supabase.from("follows").select("followee_id").eq("follower_id", uid),
    supabase.from("group_members").select("group_id, group:groups(id,name)").eq("user_id", uid),
  ]);
  const groups = (gm ?? []).map((g) => g.group as unknown as { id: string; name: string }).filter(Boolean);
  const posts = await fetchPosts(supabase, {
    ...(feed === "following" ? { authors: [uid, ...(fol ?? []).map((f) => f.followee_id)] } : {}),
    ...(feed === "groups" ? { groupIds: groups.map((g) => g.id) } : {}),
  });
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: (await todayLocal()).tz }).format(new Date()));
  const greet = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const spoons = ci?.spoons === "" || ci?.spoons == null ? null : Number(ci.spoons);
  void date;
  return (
    <div className="cols">
      <div className="stackv">
        <section className="hello">
          <div>
            <h1>{greet}, {profile.name.split(" ")[0]}</h1>
            <p style={{ margin: 0, opacity: 0.85 }}>
              {!settings.consent_collect_at ? <>Health logging is off. <Link href="/account#privacy">Turn it on</Link> to track spoons and symptoms.</>
                : ci ? <>Today: {spoons ?? "–"} spoons · pain {ci.pain ?? "–"} · fatigue {ci.fatigue ?? "–"}. <Link href="/track/checkin">Edit check-in</Link></>
                : "How many spoons do you have today? One tap logs it."}
            </p>
          </div>
          {settings.consent_collect_at ? <QuickSpoons value={spoons} /> : null}
          {spoons != null && spoons <= 3 ? <div className="nudge" style={{ color: "var(--ink)" }}>Low-spoon day. Everything here will wait — a rest break first is a good plan.</div> : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <Link className="btn" href="/track/checkin">Full check-in</Link>
            <Link className="btn ghost" href="/track" style={{ background: "#ffffff1c", color: "#fff" }}>All trackers</Link>
            {profile.show_streak ? <span style={{ color: "#e3d5f0", fontSize: 14 }}>{profile.streak} day logging streak</span> : null}
          </div>
        </section>
        <ComposeBar groups={groups} defaultAudience={settings.default_audience} initials={initials(profile.name)} hue={profile.hue} />
        <nav className="tabs" aria-label="Feed">
          {[["all", "For you"], ["following", "Following"], ["groups", "My groups"]].map(([k, l]) => (
            <Link key={k} href={`/home?feed=${k}`} className={feed === k ? "on" : ""} aria-current={feed === k ? "page" : undefined}>{l}</Link>
          ))}
        </nav>
        {posts.length ? posts.map((p) => <PostCard key={p.id} p={p} me={uid} low={settings.low_energy} />)
          : <div className="card empty mute">Nothing here yet. Join a group or follow someone to fill this feed.</div>}
      </div>
      <Rail sb={supabase} uid={uid} />
    </div>
  );
}
