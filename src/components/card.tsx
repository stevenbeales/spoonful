import type { Card } from "@/lib/types";
export function SummaryCard({ card }: { card: Card | null }) {
  if (!card) return null;
  return (
    <div className="lc">
      <b>{card.title}</b>
      <div className="lcs">{card.stats.map(([k, v]) => <span key={k}><small>{k}</small><b>{v}</b></span>)}</div>
    </div>
  );
}
