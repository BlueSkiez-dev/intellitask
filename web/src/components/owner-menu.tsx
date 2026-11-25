"use client";

import { useEffect, useRef, useState } from "react";
import { Check, UserMinus } from "lucide-react";
import { Avatar } from "@/components/status";

type Member = { id: string; name: string };

/**
 * One-click owner assignment (design system components.taskRow.ownerSlot).
 * The avatar, or the "Who?" chip when unassigned, is a button that opens the owner menu in place.
 */
export function OwnerMenu({
  members,
  ownerId,
  suggested = false,
  onTagSurface = false,
  onSelect,
  disabled = false,
}: {
  members: Member[];
  ownerId: string | null;
  suggested?: boolean;
  onTagSurface?: boolean;
  onSelect: (memberId: string | null) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const owner = members.find((m) => m.id === ownerId) ?? null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLButtonElement>(".it-menu__item")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(id: string | null) {
    setOpen(false);
    onSelect(id);
  }

  const label = owner ? (suggested ? `Suggested owner ${owner.name}. Change owner` : `Owner ${owner.name}. Change owner`) : "Assign an owner";

  return (
    <span ref={wrap} className="it-menu-wrap" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={owner ? "it-owner-btn" : `it-tag it-tag--attention${onTagSurface ? " it-tag--on-surface" : ""}`}
        aria-label={label}
        title={owner ? undefined : "Assign an owner"}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        {owner ? <Avatar id={owner.id} name={owner.name} suggested={suggested} /> : "Who?"}
      </button>
      {open && (
        <div className="it-menu" role="menu" aria-label="Choose owner">
          {members.map((m) => (
            <button key={m.id} type="button" role="menuitemradio" aria-checked={m.id === ownerId} className="it-menu__item" onClick={() => choose(m.id)}>
              <Avatar id={m.id} name={m.name} />
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
              {m.id === ownerId && <Check size={16} strokeWidth={1.5} aria-hidden="true" />}
            </button>
          ))}
          {ownerId && (
            <button type="button" role="menuitem" className="it-menu__item" style={{ marginTop: "var(--it-space-2)" }} onClick={() => choose(null)}>
              <UserMinus size={16} strokeWidth={1.5} aria-hidden="true" />
              Unassign
            </button>
          )}
        </div>
      )}
    </span>
  );
}
