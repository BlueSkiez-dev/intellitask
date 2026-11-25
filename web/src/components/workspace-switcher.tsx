"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { switchWorkspace } from "@/app/(app)/account-actions";

type Workspace = { id: string; name: string; role: string };

/** Workspace header in the sidebar. With more than one workspace it opens a menu to switch (PRD WS-01). */
export function WorkspaceSwitcher({ current, workspaces }: { current: { id: string; name: string }; workspaces: Workspace[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLElement>(".it-menu__item")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="it-ws-switch">
      <button type="button" className="it-ws" aria-haspopup="menu" aria-expanded={open} aria-busy={pending} onClick={() => setOpen((o) => !o)} title={current.name}>
        <span className="it-ws__logo" aria-hidden="true">
          {current.name.charAt(0).toUpperCase()}
        </span>
        <span className="it-ws__name">{current.name}</span>
        <ChevronsUpDown className="it-ws__chev" size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>
      {open && (
        <div className="it-menu it-menu--left it-ws-menu" role="menu" aria-label="Switch workspace">
          {workspaces.map((w) => (
            <button
              key={w.id}
              type="button"
              role="menuitemradio"
              aria-checked={w.id === current.id}
              className="it-menu__item"
              disabled={pending}
              onClick={() => {
                if (w.id === current.id) return setOpen(false);
                start(async () => {
                  await switchWorkspace(w.id);
                });
              }}
            >
              <span className="it-ws__logo it-ws__logo--sm" aria-hidden="true">
                {w.name.charAt(0).toUpperCase()}
              </span>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.name}</span>
              {w.id === current.id && <Check size={14} strokeWidth={1.5} aria-hidden="true" />}
            </button>
          ))}
          <Link href="/onboarding?new=1" role="menuitem" className="it-menu__item it-ws-menu__new" onClick={() => setOpen(false)}>
            <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
            New workspace
          </Link>
        </div>
      )}
    </div>
  );
}
