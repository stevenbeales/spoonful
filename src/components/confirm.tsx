"use client";
import { useState, type ReactNode } from "react";
/** A button that submits its form only on a second, confirming tap.
    It is always type="button" and submits explicitly, so the first tap can never submit. */
export function ConfirmSubmit({ children, confirm, className = "btn line sm" }: { children: ReactNode; confirm: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  return (
    <button type="button" className={className}
      onClick={(e) => {
        if (!armed) { setArmed(true); return; }
        e.currentTarget.form?.requestSubmit();
      }}>
      {armed ? confirm : children}
    </button>
  );
}
