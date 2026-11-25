"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} style={style} aria-busy={pending} disabled={pending}>
      {pending && <span className="it-spinner" />}
      {children}
    </button>
  );
}
