import Link from "next/link";
import { getSession } from "@/lib/session";
import { todayLocal } from "@/lib/today";
import { getEntry } from "@/lib/trackers/store";
import { Icon } from "@/components/icon";
import { initials } from "@/components/avatar";
import { TzCookie } from "@/components/tz";
import { ComposeButton } from "@/components/composer";
import { BottomNav, SideNav } from "./nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, uid, profile, settings } = await getSession();
  const { ymd } = await todayLocal();
  const [{ count: unread }, { data: convs }, { data: myGroups }, today] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", uid).is("read_at", null).neq("kind", "message"),
    supabase.from("conversation_members").select("last_read_at, conversation:conversations(last_message_at)").eq("user_id", uid),
    supabase.from("group_members").select("group:groups(id,name)").eq("user_id", uid),
    settings.consent_collect_at ? getEntry(supabase, uid, "checkin", ymd) : Promise.resolve(null),
  ]);
  const unreadMsgs = (convs ?? []).filter((c) => {
    const conv = c.conversation as unknown as { last_message_at: string } | null;
    return conv && conv.last_message_at > c.last_read_at;
  }).length;
  const groups = (myGroups ?? []).map((g) => g.group as unknown as { id: string; name: string }).filter(Boolean);
  const cls = [settings.large_text ? "big" : "", settings.low_energy ? "low" : ""].filter(Boolean).join(" ");
  return (
    <div className={`app ${cls}`}>
      <TzCookie />
      <aside className="side" aria-label="Main navigation">
        <Link className="logo" href="/home"><i><Icon name="spoon" size={18} /></i>Spoonful</Link>
        <SideNav unread={unread ?? 0} unreadMsgs={unreadMsgs} isMod={profile.role !== "member"} />
        <div className="sidefoot">
          Spoons today<b>{today?.spoons != null && today.spoons !== "" ? `${today.spoons} / 12` : "Not logged"}</b>
          <Link href="/track/checkin" style={{ color: "#e3d5f0" }}>{today ? "Update" : "Check in"}</Link>
          {profile.show_streak ? ` · ${profile.streak} day streak` : null}
        </div>
      </aside>
      <div>
        <header className="top">
          <Link className="mlogo" href="/home">Spoonful</Link>
          <form action="/search" role="search">
            <Icon name="search" size={18} />
            <input name="q" placeholder="Search people, groups and posts" aria-label="Search" />
          </form>
          <span className="sp" />
          <ComposeButton groups={groups} defaultAudience={settings.default_audience} />
          <Link className="icb msearch" href="/search" aria-label="Search"><Icon name="search" /></Link>
          <Link className="icb" href="/notifications" aria-label="Notifications"><Icon name="bell" />{unread ? <span className="dot">{unread}</span> : null}</Link>
          <Link className="icb" href="/profile" aria-label="Your profile"><span className="av s" style={{ ["--h" as string]: profile.hue }}>{initials(profile.name)}</span></Link>
        </header>
        <main><div className="wrap">{children}</div></main>
      </div>
      <BottomNav />
    </div>
  );
}
