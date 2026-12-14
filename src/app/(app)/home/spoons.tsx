"use client";
import { useOptimistic, useTransition } from "react";
import { quickSpoons } from "@/app/actions/trackers";

export function QuickSpoons({ value }: { value: number | null }) {
  const [v, setV] = useOptimistic(value);
  const [, start] = useTransition();
  return (
    <div className="chips" role="group" aria-label="Spoons today">
      {Array.from({ length: 13 }, (_, i) => (
        <button key={i} type="button" className={`chip${v === i ? " on" : ""}`} aria-pressed={v === i}
          onClick={() => start(async () => { setV(i); await quickSpoons(i); })}>{i}</button>
      ))}
    </div>
  );
}
