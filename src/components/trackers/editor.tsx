"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { saveEntry } from "@/app/actions/trackers";
import type { Rec } from "@/lib/trackers/defs";

type Ctx = { rec: Rec; get: (p: string) => any; set: (p: string, v: unknown) => void; update: (fn: (r: Rec) => void) => void };
const EditorCtx = createContext<Ctx | null>(null);
export const useEditor = () => {
  const c = useContext(EditorCtx);
  if (!c) throw new Error("useEditor outside TrackerEditor");
  return c;
};

const getP = (o: any, p: string) => p.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
function setP(o: any, p: string, v: unknown) {
  const k = p.split(".");
  let x = o;
  for (let i = 0; i < k.length - 1; i++) {
    if (x[k[i]] == null) x[k[i]] = /^\d+$/.test(k[i + 1]) ? [] : {};
    x = x[k[i]];
  }
  x[k[k.length - 1]] = v;
}

export function TrackerEditor({ tracker, periodKey, initial, children }: { tracker: string; periodKey: string; initial: Rec; children: ReactNode }) {
  const [rec, setRec] = useState<Rec>(initial);
  const [status, setStatus] = useState<"saved" | "saving" | "error" | "idle">("idle");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(rec);

  const flush = useCallback(async () => {
    setStatus("saving");
    const res = await saveEntry(tracker, periodKey, latest.current);
    if (res.ok) setStatus("saved");
    else { setStatus("error"); setError(res.error); }
  }, [tracker, periodKey]);

  const update = useCallback((fn: (r: Rec) => void) => {
    setRec((prev) => {
      const next = structuredClone(prev);
      fn(next);
      latest.current = next;
      return next;
    });
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  }, [flush]);

  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); void saveEntry(tracker, periodKey, latest.current); } }, [tracker, periodKey]);

  const ctx: Ctx = {
    rec,
    get: (p) => getP(rec, p),
    set: (p, v) => update((r) => setP(r, p, v)),
    update,
  };
  return (
    <EditorCtx.Provider value={ctx}>
      <p className="save" role="status" aria-live="polite">
        {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? error : "Changes save automatically"}
      </p>
      <div className="stackv">{children}</div>
    </EditorCtx.Provider>
  );
}

/* ---------------- fields ---------------- */
export const sevStyle = (v: unknown) =>
  v === "" || v == null
    ? undefined
    : { background: `color-mix(in srgb, var(--acc) ${Math.round(Math.min(10, Math.max(0, Number(v))) * 7)}%, var(--bg))`, color: Number(v) >= 7 ? "#fff" : undefined };

export function Num({ p, min, max, step, label, sev, disabled }: { p: string; min?: number; max?: number; step?: number; label: string; sev?: boolean; disabled?: boolean }) {
  const { get, set } = useEditor();
  const v = get(p);
  return (
    <input className="in n" type="number" inputMode="decimal" aria-label={label} min={min} max={max} step={step ?? "any"} disabled={disabled}
      value={v ?? ""} style={sev ? sevStyle(v) : undefined}
      onChange={(e) => set(p, e.target.value === "" ? "" : Number(e.target.value))} />
  );
}
export function Txt({ p, ph = "", label, type = "text" }: { p: string; ph?: string; label?: string; type?: string }) {
  const { get, set } = useEditor();
  return <input className="in" type={type} aria-label={label ?? ph} placeholder={ph} value={get(p) ?? ""} onChange={(e) => set(p, e.target.value)} />;
}
export function Area({ p, ph = "", rows = 3 }: { p: string; ph?: string; rows?: number }) {
  const { get, set } = useEditor();
  return <textarea className="in" rows={rows} aria-label={ph || "Notes"} placeholder={ph} value={get(p) ?? ""} onChange={(e) => set(p, e.target.value)} />;
}
export function Chips({ p, options, labelledBy }: { p: string; options: (string | number | [string | number, string])[]; labelledBy?: string }) {
  const { get, set } = useEditor();
  const cur = get(p);
  return (
    <div className="chips" role="group" aria-labelledby={labelledBy}>
      {options.map((o) => {
        const [v, l] = Array.isArray(o) ? o : [o, String(o)];
        const on = cur !== "" && cur != null && cur === v;
        return <button type="button" key={String(v)} className={`chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => set(p, on ? "" : v)}>{l}</button>;
      })}
    </div>
  );
}
export const Scale = ({ p, from, to }: { p: string; from: number; to: number }) => (
  <Chips p={p} options={Array.from({ length: to - from + 1 }, (_, i) => from + i)} />
);
export function Check({ p, label }: { p: string; label: string }) {
  const { get, set } = useEditor();
  return <label className="ck"><input type="checkbox" checked={!!get(p)} onChange={(e) => set(p, e.target.checked)} /> {label}</label>;
}
export function Multi({ p, options }: { p: string; options: string[] }) {
  const { get, update } = useEditor();
  const cur: string[] = Array.isArray(get(p)) ? get(p) : [];
  return (
    <div className="chips">
      {options.map((o) => {
        const on = cur.includes(o);
        return (
          <button type="button" key={o} className={`chip${on ? " on" : ""}`} aria-pressed={on}
            onClick={() => update((r) => { const a: string[] = Array.isArray(getP(r, p)) ? getP(r, p) : []; const i = a.indexOf(o); if (i < 0) a.push(o); else a.splice(i, 1); setP(r, p, a); })}>
            {o}
          </button>
        );
      })}
    </div>
  );
}
export function List({ p, ph = "" }: { p: string; ph?: string }) {
  const { get, update } = useEditor();
  const raw = get(p);
  const a: string[] = Array.isArray(raw) ? raw : [];
  return (
    <div className="list">
      {a.map((_, i) => (
        <div className="li" key={i}>
          <Txt p={`${p}.${i}`} ph={ph} label={`Item ${i + 1}`} />
          <button type="button" className="x" aria-label="Remove" onClick={() => update((r) => getP(r, p).splice(i, 1))}>×</button>
        </div>
      ))}
      <button type="button" className="btn ghost sm" onClick={() => update((r) => { if (!Array.isArray(getP(r, p))) setP(r, p, []); getP(r, p).push(""); })}>+ Add</button>
    </div>
  );
}
type Col = [key: string, label: string, kind?: "n" | "d" | "t"];
export function Rows({ p, cols, add = "Add row" }: { p: string; cols: Col[]; add?: string }) {
  const { get, update } = useEditor();
  const raw = get(p);
  const a: Rec[] = Array.isArray(raw) ? raw : [];
  return (
    <>
      <table className="grid stack">
        <thead><tr>{cols.map((c) => <th key={c[0]}>{c[1]}</th>)}<th /></tr></thead>
        <tbody>
          {a.map((_, i) => (
            <tr key={i}>
              {cols.map(([k, l, kind]) => (
                <td key={k} data-l={l}>
                  {kind === "n" ? <Num p={`${p}.${i}.${k}`} label={l} /> : <Txt p={`${p}.${i}.${k}`} label={l} type={kind === "d" ? "date" : kind === "t" ? "time" : "text"} />}
                </td>
              ))}
              <td><button type="button" className="x" aria-label="Remove row" onClick={() => update((r) => getP(r, p).splice(i, 1))}>×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn ghost sm" style={{ marginTop: 8, justifySelf: "start" }}
        onClick={() => update((r) => { if (!Array.isArray(getP(r, p))) setP(r, p, []); getP(r, p).push({}); })}>+ {add}</button>
    </>
  );
}
export function Sect({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <section className="card sec">
      <div><h3>{title}</h3>{sub ? <p className="mute" style={{ margin: 0 }}>{sub}</p> : null}</div>
      {children}
    </section>
  );
}
export function Fields({ rows }: { rows: [string, string, ("a" | "t")?, string?][] }) {
  return (
    <>
      {rows.map(([k, l, t, ph]) => (
        <div className="frow" key={k}><span>{l}</span>{t === "a" ? <Area p={k} ph={ph} rows={2} /> : <Txt p={k} ph={ph} label={l} />}</div>
      ))}
    </>
  );
}
