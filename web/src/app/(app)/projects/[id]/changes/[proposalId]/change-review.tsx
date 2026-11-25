"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Ellipsis, Trash2, CircleHelp } from "lucide-react";
import { formatShortDate } from "@/components/status";
import type { ReviewChangeSet } from "@/lib/plan";
import { saveChangeDecisions, applyChanges, discardChanges } from "./actions";

type Existing = { id: string; title: string; description: string | null; due_date: string | null; owner_id: string | null; status: string };
type Member = { id: string; name: string };
type Item = ReviewChangeSet["items"][number];

const GROUPS: { kind: Item["kind"]; title: string; help: string }[] = [
  { kind: "conflict", title: "Conflicts", help: "The new material disagrees with the current plan. Accepting takes the new value." },
  { kind: "update_task", title: "Updates to existing tasks", help: "New details for tasks already in the plan." },
  { kind: "new_task", title: "New tasks", help: "Work that isn't in the plan yet." },
  { kind: "possible_duplicate", title: "Possible duplicates", help: "These look like existing tasks, so they're skipped unless you add them." },
];

export function ChangeReview(props: {
  projectId: string;
  projectName: string;
  proposalId: string;
  initial: ReviewChangeSet;
  existing: Existing[];
  sources: { id: string; name: string }[];
  members: Member[];
  canApply: boolean;
}) {
  const { projectId, projectName, proposalId, initial, existing, sources, members, canApply } = props;
  const router = useRouter();
  const [changes, setChanges] = useState(initial);
  const [menu, setMenu] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => saveChangeDecisions(proposalId, changes), 500);
    return () => clearTimeout(t);
  }, [changes, proposalId]);

  const nameOf = (id: string | null) => (id ? members.find((m) => m.id === id)?.name ?? "Unknown" : null);
  const decide = (key: string, decision: Item["decision"]) => {
    dirty.current = true;
    setChanges((c) => ({ ...c, items: c.items.map((i) => (i.key === key ? { ...i, decision } : i)) }));
  };
  const accepted = changes.items.filter((i) => i.decision === "accept").length;

  function apply() {
    setError(null);
    start(async () => {
      const r = await applyChanges(projectId, proposalId, changes);
      if (!r.ok) return setError(r.error);
      router.push(`/projects/${projectId}?applied=${r.count}`);
    });
  }

  return (
    <main className="it-page" onClick={() => setMenu(false)}>
      <div className="it-page-head">
        <h1 className="it-title1">{projectName}</h1>
        <span className="it-tag it-tag--ai">
          <span className="it-ai-dot" aria-hidden="true" />
          Proposed changes
        </span>
        <div className="it-menu-wrap" style={{ marginLeft: "auto" }} onClick={(e) => e.stopPropagation()}>
          <button className="it-btn it-btn--ghost it-btn--icon" aria-label="More actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            <Ellipsis size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
          {menu && (
            <div className="it-menu" role="menu">
              <button className="it-menu__item it-menu__item--danger" role="menuitem" onClick={() => setConfirmDiscard(true)}>
                <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                Discard these changes
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="it-reading" style={{ marginTop: "var(--it-space-3)" }}>
        {changes.summary}{" "}
        <span className="it-caption" style={{ whiteSpace: "nowrap" }}>
          AI comparison of {sources.length} new {sources.length === 1 ? "source" : "sources"} with the current plan. Nothing changes until you apply.
        </span>
      </p>

      {changes.questions.length > 0 && (
        <section className="it-band" style={{ marginTop: "var(--it-space-5)" }} aria-label="Open questions">
          {changes.questions.slice(0, 3).map((q) => (
            <div key={q.key} className="it-band__item">
              <CircleHelp size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="it-band__text">
                <b>{q.question}</b> <span className="it-secondary">{q.why}</span>
              </span>
            </div>
          ))}
          {changes.questions.length > 3 && <span className="it-caption">+{changes.questions.length - 3} more questions</span>}
        </section>
      )}

      {changes.items.length === 0 && (
        <div className="it-empty">
          <h2 className="it-title3">No changes needed</h2>
          <p className="it-secondary it-body-sm">The new material doesn&apos;t add anything the plan doesn&apos;t already cover.</p>
        </div>
      )}

      <div style={{ marginTop: "var(--it-space-7)" }}>
        {GROUPS.map((g) => {
          const items = changes.items.filter((i) => i.kind === g.kind);
          if (!items.length) return null;
          return (
            <section key={g.kind} className="it-ws-section" aria-labelledby={`g-${g.kind}`}>
              <h2 id={`g-${g.kind}`} className="it-title2">
                {g.title}
              </h2>
              <p className="it-ws-meta">{g.help}</p>
              <div className="it-stack" style={{ gap: "var(--it-space-3)" }}>
                {items.map((i) => (
                  <ChangeCard key={i.key} item={i} current={existing.find((t) => t.id === i.task_id) ?? null} nameOf={nameOf} sourceName={sources.find((s) => s.id === i.evidence.source_id)?.name ?? "New source"} onDecide={(d) => decide(i.key, d)} canApply={canApply} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {error && (
        <p className="it-field__error" role="alert" style={{ marginTop: "var(--it-space-4)" }}>
          {error}
        </p>
      )}

      {canApply && changes.items.length > 0 && (
        <div className="it-fbar-dock">
          <div className="it-fbar" role="region" aria-label="Apply changes">
            <span className="it-row-flex">
              <span className="it-ai-dot it-ai-dot--on-dark" aria-hidden="true" />
              <b>{accepted}</b>&nbsp;accepted
            </span>
            <span className="it-fbar__muted">{changes.items.length - accepted} skipped</span>
            <button className="it-btn it-btn--sm it-btn--commit" onClick={apply} aria-busy={pending} disabled={pending}>
              {pending && <span className="it-spinner" />}
              Apply {accepted} {accepted === 1 ? "change" : "changes"}
            </button>
          </div>
        </div>
      )}

      {confirmDiscard && (
        <div className="it-scrim" onClick={() => setConfirmDiscard(false)}>
          <div className="it-dialog" role="dialog" aria-modal="true" aria-labelledby="dc-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="dc-title" className="it-title3">
              Discard these changes?
            </h2>
            <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-2) 0 0" }}>
              The plan stays exactly as it is. Your sources stay in the project.
            </p>
            <div className="it-dialog__actions">
              <button className="it-btn" autoFocus onClick={() => setConfirmDiscard(false)}>
                Cancel
              </button>
              <button className="it-btn it-btn--danger" onClick={() => start(async () => (await discardChanges(projectId, proposalId), router.push(`/projects/${projectId}`)))}>
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function ChangeCard({
  item: i,
  current,
  nameOf,
  sourceName,
  onDecide,
  canApply,
}: {
  item: Item;
  current: Existing | null;
  nameOf: (id: string | null) => string | null;
  sourceName: string;
  onDecide: (d: Item["decision"]) => void;
  canApply: boolean;
}) {
  const p = i.proposed;
  const isNew = i.kind === "new_task" || i.kind === "possible_duplicate";
  type Row = { label: string; before: string | null; after: string | null };
  const rows: Row[] = isNew
    ? [
        { label: "Owner", before: null, after: nameOf(p.owner_member_id) ?? (p.owner_name_in_source ? `"${p.owner_name_in_source}" · not matched` : "Unassigned") },
        { label: "Due", before: null, after: p.due_date ? formatShortDate(p.due_date) : "Not set" },
      ]
    : ([
        p.title ? { label: "Title", before: current?.title ?? null, after: p.title } : null,
        p.due_date ? { label: "Due", before: current?.due_date ? formatShortDate(current.due_date) : "Not set", after: formatShortDate(p.due_date) } : null,
        p.owner_member_id ? { label: "Owner", before: nameOf(current?.owner_id ?? null) ?? "Unassigned", after: nameOf(p.owner_member_id) } : null,
        p.description ? { label: "Details", before: current?.description ?? "None", after: p.description } : null,
      ] as (Row | null)[]).filter((r): r is Row => !!r);

  const acceptLabel = i.kind === "possible_duplicate" ? "Add anyway" : i.kind === "conflict" ? "Use new value" : "Accept";
  const rejectLabel = i.kind === "possible_duplicate" ? "Skip" : i.kind === "conflict" ? "Keep current" : "Skip";
  const accepted = i.decision === "accept";

  return (
    <article className="it-card" style={{ background: accepted ? "var(--it-semantic-bg-surface)" : "transparent", boxShadow: accepted ? undefined : "inset 0 0 0 1px var(--it-semantic-line-subtle)" }} aria-label={isNew ? p.title ?? "New task" : current?.title ?? "Change"}>
      <div className="it-row-flex" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, color: accepted ? undefined : "var(--it-semantic-text-muted)" }}>{isNew ? p.title : current?.title ?? "Existing task"}</div>
          {i.kind === "possible_duplicate" && current && <div className="it-caption">Looks like existing task: “{current.title}”</div>}
          <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-1) 0 0" }}>
            {i.reason}
          </p>
        </div>
        {i.confidence !== "high" && <span className="it-tag it-tag--attention">{i.confidence === "unclear" ? "Unclear in source" : "Needs confirmation"}</span>}
        {canApply && (
          <div className="it-seg" role="radiogroup" aria-label="Decision">
            <button className="it-seg__item" role="radio" aria-checked={accepted} onClick={() => onDecide("accept")}>
              {acceptLabel}
            </button>
            <button className="it-seg__item" role="radio" aria-checked={!accepted} onClick={() => onDecide("reject")}>
              {rejectLabel}
            </button>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <dl className="it-kv" style={{ marginTop: "var(--it-space-3)" }}>
          {rows.map((r) => (
            <div key={r.label} style={{ justifyContent: "flex-start" }}>
              <dt style={{ width: 70 }}>{r.label}</dt>
              <dd style={{ textAlign: "left", display: "flex", alignItems: "center", gap: "var(--it-space-2)", flexWrap: "wrap" }}>
                {r.before !== null && (
                  <>
                    <span style={{ textDecoration: "line-through", color: "var(--it-semantic-text-muted)" }}>{r.before}</span>
                    <ArrowRight size={14} strokeWidth={1.5} aria-label="changes to" />
                  </>
                )}
                <span style={{ fontWeight: 500 }}>{r.after}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="it-panel__quote" style={{ marginTop: "var(--it-space-3)" }}>
        <div className="it-row-flex it-caption" style={{ marginBottom: 4 }}>
          <FileText size={14} strokeWidth={1.5} aria-hidden="true" />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {sourceName} · {i.evidence.locator}
          </span>
        </div>
        <p className="it-quote">&ldquo;{i.evidence.quote}&rdquo;</p>
      </div>
    </article>
  );
}
