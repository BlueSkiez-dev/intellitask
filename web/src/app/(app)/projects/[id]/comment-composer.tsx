"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/status";
import { addComment, editComment } from "./actions";

type Member = { id: string; name: string };

/** Comment box with @mentions (PRD COL-02). Suggestions only include people with access to the project. With `edit`, it edits an existing comment in place. */
export function CommentComposer({
  projectId,
  taskId,
  members,
  onPosted,
  edit,
  onCancel,
}: {
  projectId: string;
  taskId: string;
  members: Member[];
  onPosted: () => void;
  edit?: { commentId: string; body: string };
  onCancel?: () => void;
}) {
  const [body, setBody] = useState(edit?.body ?? "");
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);

  const suggestions = query === null ? [] : members.filter((m) => m.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);

  function onChange(value: string) {
    setBody(value);
    const caret = ref.current?.selectionStart ?? value.length;
    const before = value.slice(0, caret);
    const m = before.match(/(?:^|\s)@([\w .'-]{0,30})$/);
    setQuery(m ? m[1] : null);
    setActive(0);
  }

  function pick(member: Member) {
    const el = ref.current;
    const caret = el?.selectionStart ?? body.length;
    const before = body.slice(0, caret).replace(/@([\w .'-]{0,30})$/, `@${member.name} `);
    const next = before + body.slice(caret);
    setBody(next);
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  }

  function submit() {
    const mentions = members.filter((m) => body.includes(`@${m.name}`)).map((m) => m.id);
    setError(null);
    start(async () => {
      const r = edit ? await editComment(projectId, edit.commentId, body, mentions) : await addComment(projectId, taskId, body, mentions);
      if (!r.ok) return setError(r.error ?? "Couldn't post the comment.");
      if (!edit) setBody("");
      onPosted();
    });
  }

  return (
    <div className="it-composer-box">
      {suggestions.length > 0 && (
        <div className="it-menu" role="listbox" aria-label="Mention someone">
          {suggestions.map((m, i) => (
            <button
              key={m.id}
              type="button"
              role="option"
              aria-selected={i === active}
              className="it-menu__item"
              style={i === active ? { background: "var(--it-semantic-bg-hover)" } : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
            >
              <Avatar id={m.id} name={m.name} />
              {m.name}
            </button>
          ))}
        </div>
      )}
      <label className="sr-only" htmlFor={edit ? `e-${edit.commentId}` : `c-${taskId}`}>
        {edit ? "Edit comment" : "Comment"}
      </label>
      <textarea
        id={edit ? `e-${edit.commentId}` : `c-${taskId}`}
        autoFocus={!!edit}
        ref={ref}
        className="it-input"
        style={{ minHeight: 72 }}
        value={body}
        placeholder="Add a comment. Type @ to mention someone"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (suggestions.length) {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % suggestions.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a - 1 + suggestions.length) % suggestions.length);
            } else if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              pick(suggestions[active]);
            } else if (e.key === "Escape") setQuery(null);
            return;
          }
          if (e.key === "Escape" && onCancel) onCancel();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
        }}
      />
      {error && (
        <p className="it-field__error" role="alert" style={{ margin: "var(--it-space-1-5) 0 0" }}>
          {error}
        </p>
      )}
      <div className="it-row-flex" style={{ justifyContent: "space-between", marginTop: "var(--it-space-2)" }}>
        <span className="it-caption">
          <span className="it-kbd">Ctrl</span> <span className="it-kbd">Enter</span> to {edit ? "save" : "post"}
        </span>
        <span className="it-row-flex">
          {onCancel && (
            <button className="it-btn it-btn--sm it-btn--ghost" onClick={onCancel} disabled={pending}>
              Cancel
            </button>
          )}
          <button className="it-btn it-btn--sm it-btn--primary" onClick={submit} aria-busy={pending} disabled={pending}>
            {pending && <span className="it-spinner" />}
            {edit ? "Save" : "Comment"}
          </button>
        </span>
      </div>
    </div>
  );
}
