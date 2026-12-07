"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { StatusRing, STATUS_LABEL, type TaskStatus } from "@/components/status";

// Pending approval isn't picked by hand: choosing Completed on a shared task leads there. It's listed only while a task is in it.
const ORDER: TaskStatus[] = ["ready", "in_motion", "waiting", "blocked", "in_review", "completed", "cancelled"];

/** Status ring as a button that opens the status menu (design system components.checkboxAndStatus.interaction). */
export function StatusMenu({ status, onSelect, disabled = false, needsApproval = false }: { status: TaskStatus; onSelect: (s: TaskStatus) => void; disabled?: boolean; needsApproval?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLButtonElement>("[aria-checked='true']")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (disabled) {
    return (
      <span title={STATUS_LABEL[status]}>
        <StatusRing status={status} />
        <span className="sr-only">{STATUS_LABEL[status]}</span>
      </span>
    );
  }

  return (
    <span ref={wrap} className="it-menu-wrap" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="it-check-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Status: ${STATUS_LABEL[status]}. Change status`} title={STATUS_LABEL[status]} onClick={() => setOpen((o) => !o)}>
        <StatusRing status={status} />
      </button>
      {open && (
        <div className="it-menu it-menu--left" role="menu" aria-label="Change status">
          {(status === "pending_approval" ? ORDER.flatMap((s) => (s === "completed" ? (["pending_approval", s] as TaskStatus[]) : [s])) : ORDER).map((s) => (
            <button
              key={s}
              type="button"
              role="menuitemradio"
              aria-checked={s === status}
              className="it-menu__item"
              onClick={() => {
                setOpen(false);
                if (s !== status) onSelect(s);
              }}
            >
              <StatusRing status={s} />
              <span style={{ flex: 1 }}>
                {STATUS_LABEL[s]}
                {s === "completed" && needsApproval && status !== "completed" && status !== "pending_approval" && <span className="it-caption it-muted"> · needs approval</span>}
              </span>
              {s === status && <Check size={16} strokeWidth={1.5} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
