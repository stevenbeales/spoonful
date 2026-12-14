import Link from "next/link";

type U = { handle: string; name: string; hue: number };
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export function Avatar({ u, size = "", link = true }: { u: U | null; size?: "" | "s" | "lg"; link?: boolean }) {
  if (!u) return <span className={`av ${size}`} style={{ ["--h" as string]: 0 }}>?</span>;
  const inner = initials(u.name);
  const style = { ["--h" as string]: u.hue };
  return link ? (
    <Link className={`av ${size}`} href={`/u/${u.handle}`} style={style} aria-label={u.name}>{inner}</Link>
  ) : (
    <span className={`av ${size}`} style={style} aria-hidden="true">{inner}</span>
  );
}
