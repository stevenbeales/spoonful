"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";

const NAV: [string, string, IconName][] = [
  ["/home", "Home", "home"], ["/track", "Track", "track"], ["/insights", "Insights", "chart"],
  ["/groups", "Groups", "groups"], ["/messages", "Messages", "msg"], ["/events", "Meetups", "cal"],
  ["/notifications", "Notifications", "bell"], ["/profile", "Profile", "user"],
];
const MORE: [string, string, IconName][] = [["/account", "Account", "gear"], ["/plans", "Plans", "star"]];

export function SideNav({ unread, unreadMsgs, isMod }: { unread: number; unreadMsgs: number; isMod: boolean }) {
  const path = usePathname();
  const on = (h: string) => path === h || path.startsWith(h + "/");
  const link = ([h, l, i]: [string, string, IconName]) => (
    <Link key={h} href={h} className={on(h) ? "on" : ""} aria-current={on(h) ? "page" : undefined}>
      <Icon name={i} /> {l}
      {h === "/notifications" && unread ? <span className="badge">{unread}</span> : null}
      {h === "/messages" && unreadMsgs ? <span className="badge">{unreadMsgs}</span> : null}
    </Link>
  );
  return (
    <nav className="nav">
      {NAV.map(link)}
      <div className="sep" />
      {MORE.map(link)}
      {isMod ? link(["/admin", "Moderation", "shield"]) : null}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="bnav" aria-label="Main navigation">
      {NAV.slice(0, 5).map(([h, l, i]) => (
        <Link key={h} href={h} className={path.startsWith(h) ? "on" : ""}><Icon name={i} size={22} />{l}</Link>
      ))}
    </nav>
  );
}
