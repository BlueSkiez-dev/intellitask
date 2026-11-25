"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { Avatar } from "@/components/status";
import { addCollaborator, removeCollaborator } from "./actions";

type Member = { id: string; name: string };

/** Small overlapping avatars for task rows: up to two collaborators, then +N. */
export function CollaboratorStack({ ids, members }: { ids: string[]; members: Member[] }) {
  const people = ids.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[];
  if (!people.length) return null;
  const shown = people.slice(0, 2);
  const names = people.map((p) => p.name).join(", ");
  return (
    <span className="it-collab-stack" title={`Collaborators: ${names}`} aria-label={`Collaborators: ${names}`} role="img">
      {shown.map((p) => (
        <Avatar key={p.id} id={p.id} name={p.name} />
      ))}
      {people.length > 2 && <span className="it-collab-stack__more">+{people.length - 2}</span>}
    </span>
  );
}

/**
 * Task panel control (PRD TSK-02): one accountable owner stays separate; collaborators are added or removed here.
 * Changes are optimistic and saved immediately; the database enforces permissions and notifies new collaborators.
 */
export function TaskCollaborators(props: { projectId: string; taskId: string; ownerId: string | null; ids: string[]; members: Member[]; canEdit: boolean; onChanged: () => void }) {
  const { projectId, taskId, ownerId, members, canEdit, onChanged } = props;
  const [ids, setIds] = useOptimistic(props.ids);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const wrap = useRef<HTMLSpanElement>(null);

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

  function toggle(id: string) {
    const on = ids.includes(id);
    setError(null);
    start(async () => {
      setIds(on ? ids.filter((x) => x !== id) : [...ids, id]);
      const r = on ? await removeCollaborator(projectId, taskId, id) : await addCollaborator(projectId, taskId, id);
      if (!r.ok) setError(r.error ?? "Couldn't change collaborators.");
      onChanged();
    });
  }

  const people = ids.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[];
  const choices = members.filter((m) => m.id !== ownerId);

  return (
    <span ref={wrap} className="it-menu-wrap it-collab">
      <span className="it-collab__people">
        {people.length === 0 && !canEdit && <span className="it-muted">None</span>}
        {people.map((p) => (
          <Avatar key={p.id} id={p.id} name={p.name} />
        ))}
        {canEdit && (
          <button type="button" className="it-btn it-btn--ghost it-btn--xs" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <Plus size={12} strokeWidth={1.5} aria-hidden="true" />
            {people.length ? "Edit" : "Add"}
          </button>
        )}
      </span>
      {open && (
        <div className="it-menu" role="menu" aria-label="Collaborators">
          <p className="it-caption it-muted" style={{ margin: "var(--it-space-1) var(--it-space-2) var(--it-space-1-5)" }}>
            Collaborators help; the owner stays accountable.
          </p>
          {choices.map((m) => (
            <button key={m.id} type="button" role="menuitemcheckbox" aria-checked={ids.includes(m.id)} className="it-menu__item" onClick={() => toggle(m.id)}>
              <Avatar id={m.id} name={m.name} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
              {ids.includes(m.id) && <Check size={14} strokeWidth={1.5} aria-hidden="true" />}
            </button>
          ))}
          {choices.length === 0 && <p className="it-caption" style={{ margin: "var(--it-space-2)" }}>No one else is in this workspace yet.</p>}
        </div>
      )}
      {error && (
        <span className="it-caption" role="alert" style={{ color: "var(--it-semantic-feedback-danger-fg)", display: "block" }}>
          {error}
        </span>
      )}
    </span>
  );
}
