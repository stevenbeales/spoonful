import "server-only";
import { cookies } from "next/headers";
import { parseYmd } from "@/lib/dates";

/** The member's local date. The browser stores its time zone in the `tz` cookie. */
export async function todayLocal(): Promise<{ ymd: string; date: Date; tz: string }> {
  const tz = (await cookies()).get("tz")?.value || "America/New_York";
  let ymd: string;
  try {
    ymd = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    ymd = new Date().toISOString().slice(0, 10);
  }
  return { ymd, date: parseYmd(ymd), tz };
}
