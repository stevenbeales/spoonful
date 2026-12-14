// Server-rendered SVG charts (no client JS). Drawn in a fixed viewBox and scaled to the card width.
type Series = { label: string; color: string; values: (number | null)[] };

export function LineChart({ series, labels, max = 10, height = 260 }: { series: Series[]; labels: string[]; max?: number; height?: number }) {
  const W = 760, H = height, L = 28, R = 74, T = 10, B = 24, iw = W - L - R, ih = H - T - B, n = labels.length;
  const x = (i: number) => L + (i * iw) / Math.max(n - 1, 1);
  const y = (v: number) => T + ih - (v / max) * ih;
  const ends: { y: number; label: string; color: string; x: number }[] = [];
  const paths = series.map((s) => {
    let d = "", pen = false, last = -1;
    s.values.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      pen = true; last = i;
    });
    if (last >= 0) ends.push({ y: y(s.values[last]!), label: s.label, color: s.color, x: x(last) });
    return <path key={s.label} d={d} fill="none" stroke={s.color} strokeWidth={2.4} strokeLinejoin="round" />;
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  const ticks = [0, Math.round(n / 4), Math.round(n / 2), Math.round((3 * n) / 4), n - 1].filter((v, i, a) => v >= 0 && a.indexOf(v) === i);
  return (
    <svg className="ch" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Line chart of ${series.map((s) => s.label).join(", ")}`}>
      {[0, max / 2, max].map((v) => (
        <g key={v}><line x1={L} x2={L + iw} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--mute)">{v}</text></g>
      ))}
      {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize={12} fill="var(--mute)">{labels[i]}</text>)}
      {paths}
      {ends.map((e) => <text key={e.label} x={e.x + 8} y={e.y + 4} fontSize={13} fontWeight={700} fill={e.color}>{e.label}</text>)}
    </svg>
  );
}

export function BarChart({ values, labels, max = 12, low = 3, height = 170 }: { values: (number | null)[]; labels: string[]; max?: number; low?: number; height?: number }) {
  const W = 760, H = height, L = 28, T = 8, B = 24, iw = W - L - 8, ih = H - T - B, bw = iw / values.length;
  return (
    <svg className="ch" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bar chart of daily spoons">
      {[0, max / 2, max].map((v) => {
        const yy = T + ih - (v / max) * ih;
        return <g key={v}><line x1={L} x2={W - 8} y1={yy} y2={yy} stroke="var(--line)" /><text x={L - 6} y={yy + 4} textAnchor="end" fontSize={12} fill="var(--mute)">{v}</text></g>;
      })}
      {values.map((v, i) => {
        if (v == null) return null;
        const bh = (v / max) * ih;
        return <rect key={i} x={L + i * bw + 1.5} y={T + ih - bh} width={Math.max(bw - 3, 1)} height={bh} rx={2} fill={v <= low ? "#d9512f" : "#5a3283"}><title>{`${labels[i]}: ${v}`}</title></rect>;
      })}
      {[0, Math.floor(values.length / 2), values.length - 1].map((i) => <text key={i} x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="var(--mute)">{labels[i]}</text>)}
    </svg>
  );
}
