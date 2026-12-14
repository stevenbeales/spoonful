import Link from "next/link";
import { getSession } from "@/lib/session";
import { todayLocal } from "@/lib/today";
import { appointmentText, loadInsights } from "@/lib/insights";
import { CopyButton } from "@/components/copy";

export const metadata = { title: "Appointment summary" };

export default async function Summary() {
  const { supabase, uid, settings } = await getSession();
  if (!settings.consent_collect_at) return <p className="err">Health logging is off.</p>;
  const { date } = await todayLocal();
  const text = appointmentText(await loadInsights(supabase, uid, date), date);
  return (
    <div className="stackv" style={{ maxWidth: 820 }}>
      <Link href="/insights" className="mute" style={{ textDecoration: "none" }}>← Insights</Link>
      <h1>Appointment summary</h1>
      <p className="mute" style={{ margin: 0 }}>The last 14 days, ready to paste into a patient portal or bring to your appointment. Nothing is sent anywhere.</p>
      <textarea className="in" rows={18} readOnly value={text} aria-label="Summary text" />
      <div><CopyButton text={text} /></div>
    </div>
  );
}
