export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => {
  const [a, b, c] = s.split("-").map(Number);
  return new Date(a, (b || 1) - 1, c || 1);
};
export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const monday = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const fmt = (d: Date, o: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  d.toLocaleDateString("en-US", o);
export function ago(iso: string | Date) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return fmt(new Date(iso));
}
export const hoursAgoISO = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
