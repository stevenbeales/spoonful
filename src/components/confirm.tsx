"use client";
import { useState, type ReactNode } from "react";
/** A submit button that needs a second tap. */
export function ConfirmSubmit({ children, confirm, className = "btn line sm" }: { children: ReactNode; confirm: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <button type="submit" className={className}>{confirm}</button>
  ) : (
    <button type="button" className={className} onClick={() => setArmed(true)}>{children}</button>
  );
}
