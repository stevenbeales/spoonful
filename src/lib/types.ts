export type Profile = {
  id: string; handle: string; name: string; bio: string; since: string; tags: string[]; hue: number;
  role: "member" | "moderator" | "admin"; dm_policy: "everyone" | "followers" | "nobody";
  show_streak: boolean; streak: number; created_at: string;
};
export type Settings = {
  user_id: string; onboarded_at: string | null; consent_collect_at: string | null; consent_share_at: string | null;
  default_audience: "everyone" | "followers" | "private"; large_text: boolean; low_energy: boolean;
  email_digest: boolean; checkin_reminder: boolean;
};
export type Card = { title: string; stats: [string, string][] };
export type PostRow = {
  id: string; author_id: string; group_id: string | null; body: string; audience: string;
  content_note: string | null; card: Card | null; created_at: string; hidden: boolean; flagged: boolean;
  author: Pick<Profile, "id" | "handle" | "name" | "hue"> | null;
  group: { slug: string; name: string } | null;
  reactions: { user_id: string; kind: string }[];
  comments: { id: string; body: string; created_at: string; author_id: string; author: Pick<Profile, "id" | "handle" | "name" | "hue"> | null }[];
};
