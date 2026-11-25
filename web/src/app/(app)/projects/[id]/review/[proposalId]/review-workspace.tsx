"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ellipsis, CircleHelp, CalendarClock, X, FileText, ClipboardType, Trash2 } from "lucide-react";
import { DraftRing, formatShortDate } from "@/components/status";
import { OwnerMenu } from "@/components/owner-menu";
import { planCounts, type ReviewPlan, type ReviewTask, type ReviewQuestion } from "@/lib/plan";
import { saveDraft, publishDraft, discardDraft } from "./actions";

type Source = { id: string; name: string; kind: string };
type Member = { id: string; name: string };

const icon = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

export function ReviewWorkspace(props: {
  projectId: string;
  projectName: string;
  proposalId: string;
  initialPlan: ReviewPlan;
  sources: Source[];
  members: Member[];
  canPublish: boolean;
}) {
  const { projectId, projectName, proposalId, initialPlan, sources, members, canPublish } = props;
  const router = useRouter();
  const [plan, setPlan] = useState<ReviewPlan>(initialPlan);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [dialog, setDialog] = useState<null | "publish" | "discard">(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = useRef(false);

  // Autosave edits so nothing is lost between review sections (PRD REV-01).
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => {
      saveDraft(proposalId, plan).then((r) => {
        if (!r.ok) setToast("Couldn't save your last change. Check your connection.");
      });
    }, 600);
    return () => clearTimeout(t);
  }, [plan, proposalId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const allTasks = useMemo(() => plan.workstreams.flatMap((w) => w.tasks), [plan]);
  const counts = planCounts(plan);
  const task = allTasks.find((t) => t.key === selected && !t.removed) ?? null;
  const memberName = (id: string | null) => members.find((m) => m.id === id)?.name ?? null;
  // Attention band overflow (design system v1.1.0): most important 3 first, the rest behind "Show N more".
  const KIND_ORDER: ReviewQuestion["kind"][] = ["owner", "due_date", "dependency", "scope", "other"];
  const openQuestions = plan.questions
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => !q.resolved)
    .sort((a, b) => KIND_ORDER.indexOf(a.q.kind) - KIND_ORDER.indexOf(b.q.kind) || a.i - b.i)
    .map(({ q }) => q);
  const hiddenQuestions = Math.max(0, openQuestions.length - 3);
  const visibleQuestions = showAllQuestions ? openQuestions : openQuestions.slice(0, 3);

  function mutate(fn: (p: ReviewPlan) => ReviewPlan) {
    dirty.current = true;
    setPlan((p) => fn(structuredClone(p)));
  }
  function patchTask(key: string, patch: Partial<ReviewTask>) {
    mutate((p) => {
      for (const w of p.workstreams) for (const t of w.tasks) if (t.key === key) Object.assign(t, patch);
      return p;
    });
  }
  function resolveQuestionsFor(taskKey: string, kind: ReviewQuestion["kind"]) {
    mutate((p) => {
      p.questions.forEach((q) => {
        if (q.task_key === taskKey && q.kind === kind) q.resolved = true;
      });
      return p;
    });
  }
  function assignOwner(key: string, memberId: string) {
    const t = allTasks.find((x) => x.key === key);
    if (!t) return;
    patchTask(key, { owner: { ...t.owner, member_id: memberId || null, kind: memberId ? "explicit" : "none" }, edited: true });
    if (memberId) resolveQuestionsFor(key, "owner");
  }
  function setDue(key: string, date: string) {
    const t = allTasks.find((x) => x.key === key);
    if (!t) return;
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return; // only real calendar dates reach the database
    patchTask(key, { due: { ...t.due, date: date || null, status: date ? "explicit" : "none", options: [] }, edited: true });
    if (date) resolveQuestionsFor(key, "due_date");
  }
  function confirm(key: string) {
    patchTask(key, { confirmed: true });
    const next = allTasks.find((t) => t.key !== key && !t.removed && !t.confirmed);
    if (next) setSelected(next.key);
  }
  function remove(key: string) {
    patchTask(key, { removed: true });
    setSelected(null);
    setToast("Task removed from the draft.");
  }
  function reviewNext() {
    const order = allTasks.filter((t) => !t.removed && !t.confirmed);
    if (!order.length) return;
    const i = order.findIndex((t) => t.key === selected);
    setSelected(order[(i + 1) % order.length].key);
    setEditing(false);
  }

  function doPublish() {
    setError(null);
    startTransition(async () => {
      const r = await publishDraft(projectId, proposalId, plan);
      if (!r.ok) {
        setError(r.error);
        setDialog(null);
        return;
      }
      router.push(`/projects/${projectId}?published=${r.count}`);
    });
  }
  function doDiscard() {
    startTransition(async () => {
      await discardDraft(projectId, proposalId);
      router.push(`/projects/${projectId}`);
    });
  }

  const sourceOf = (id: string) => sources.find((s) => s.id === id);
  const dateLabel = (t: ReviewTask) => (t.due.date ? formatShortDate(t.due.date) : "");

  return (
    <>
      <main className="it-page" onClick={() => setMenuOpen(false)}>
        <div className="it-page-head">
          <h1 className="it-title1">{projectName}</h1>
          <span className="it-tag it-tag--ai">
            <span className="it-ai-dot" aria-hidden="true" />
            AI draft
          </span>
          <div className="it-menu-wrap" style={{ marginLeft: "auto" }} onClick={(e) => e.stopPropagation()}>
            <button className="it-btn it-btn--ghost it-btn--icon" aria-label="More actions" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
              <Ellipsis {...icon} />
            </button>
            {menuOpen && (
              <div className="it-menu" role="menu">
                <button
                  className="it-menu__item it-menu__item--danger"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setDialog("discard");
                  }}
                >
                  <Trash2 {...icon} />
                  Discard draft
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="it-reading" style={{ marginTop: "var(--it-space-3)" }}>
          {plan.summary} {plan.insight && <span className="it-highlight-ai">{plan.insight}</span>}{" "}
          <span className="it-caption" style={{ whiteSpace: "nowrap" }}>
            AI summary from {sources.length} {sources.length === 1 ? "source" : "sources"}
          </span>
        </p>

        {plan.decisions.length > 0 && (
          <div className="it-card it-card--sunken" style={{ marginTop: "var(--it-space-5)", maxWidth: "var(--it-layout-reading-max-width)" }}>
            <div className="it-label" style={{ marginBottom: "var(--it-space-1-5)" }}>
              Decisions made
            </div>
            <ul className="it-body-sm it-secondary" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
              {plan.decisions.map((d, i) => (
                <li key={i}>{d.text}</li>
              ))}
            </ul>
          </div>
        )}

        {openQuestions.length > 0 && (
          <section className="it-band" style={{ marginTop: "var(--it-space-5)" }} aria-label="Open questions">
            {visibleQuestions.map((q) => (
              <QuestionItem
                key={q.key}
                q={q}
                members={members}
                onAssign={(memberId) => q.task_key && assignOwner(q.task_key, memberId)}
                onDate={(date) => q.task_key && setDue(q.task_key, date)}
                onResolve={(reason) =>
                  mutate((p) => {
                    const x = p.questions.find((y) => y.key === q.key);
                    if (x) {
                      x.resolved = true;
                      x.dismissed_reason = reason;
                    }
                    return p;
                  })
                }
                onShowTask={() => q.task_key && setSelected(q.task_key)}
              />
            ))}
            {hiddenQuestions > 0 && (
              <div>
                <button className="it-btn it-btn--ghost it-btn--sm" aria-expanded={showAllQuestions} onClick={() => setShowAllQuestions((s) => !s)}>
                  {showAllQuestions ? "Show fewer" : `Show ${hiddenQuestions} more`}
                </button>
              </div>
            )}
          </section>
        )}

        {error && (
          <p className="it-field__error" role="alert" style={{ marginTop: "var(--it-space-4)" }}>
            {error}
          </p>
        )}

        <div style={{ marginTop: "var(--it-space-7)" }}>
          {plan.workstreams.map((w) => {
            const visible = w.tasks.filter((t) => !t.removed);
            if (!visible.length) return null;
            const dates = visible.map((t) => t.due.date).filter(Boolean).sort() as string[];
            return (
              <section key={w.name} className="it-ws-section" aria-label={w.name}>
                <h2 className="it-title2">{w.name}</h2>
                <p className="it-ws-meta">
                  {visible.length} {visible.length === 1 ? "task" : "tasks"}
                  {dates.length ? ` · due by ${formatShortDate(dates[dates.length - 1])}` : ""}
                </p>
                <div role="listbox" aria-label={`${w.name} tasks`}>
                  {visible.map((t) => {
                    const ownerName = memberName(t.owner.member_id);
                    const ambiguous = t.due.status === "ambiguous" && !t.due.date;
                    const isAi = !t.confirmed;
                    return (
                      <div
                        key={t.key}
                        role="option"
                        tabIndex={0}
                        aria-selected={selected === t.key}
                        className={`it-row${isAi ? " it-row--ai" : ""}`}
                        onClick={() => {
                          setSelected(t.key);
                          setEditing(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelected(t.key);
                          }
                        }}
                      >
                        <button
                          className="it-check-btn"
                          aria-label={t.confirmed ? `Confirmed: ${t.title}` : `Confirm AI suggestion: ${t.title}`}
                          title={t.confirmed ? "Confirmed" : "AI inferred. Click to confirm"}
                          onClick={(e) => {
                            e.stopPropagation();
                            patchTask(t.key, { confirmed: !t.confirmed });
                          }}
                        >
                          <DraftRing confirmed={t.confirmed} />
                        </button>
                        <span className="it-row__title">{t.title}</span>
                        {t.milestone && <span className="it-tag">Milestone</span>}
                        <OwnerMenu
                          members={members}
                          ownerId={ownerName ? t.owner.member_id : null}
                          suggested={t.owner.kind === "suggested"}
                          onTagSurface={selected === t.key}
                          onSelect={(id) => assignOwner(t.key, id ?? "")}
                        />
                        {ambiguous ? (
                          <span className="it-tag it-tag--attention" title={t.due.phrase ? `Source says "${t.due.phrase}"` : undefined}>
                            Which day?
                          </span>
                        ) : (
                          <span className="it-row__date">{dateLabel(t)}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {canPublish ? (
          <div className="it-fbar-dock">
            <div className="it-fbar" role="region" aria-label="Publish">
              <span className="it-row-flex">
                <span className="it-ai-dot it-ai-dot--on-dark" aria-hidden="true" />
                <b>{counts.toConfirm}</b>&nbsp;to confirm
              </span>
              <span className="it-fbar__muted">
                {counts.questions} {counts.questions === 1 ? "question" : "questions"} · {counts.ready} ready
              </span>
              {counts.toConfirm > 0 && (
                <button className="it-btn it-btn--sm" onClick={reviewNext}>
                  Review next
                </button>
              )}
              <button className="it-btn it-btn--sm it-btn--commit" onClick={() => (counts.toConfirm > 0 || counts.questions > 0 ? setDialog("publish") : doPublish())} aria-busy={pending}>
                {pending && <span className="it-spinner" />}
                Publish plan
              </button>
            </div>
          </div>
        ) : (
          <p className="it-caption" style={{ marginTop: "var(--it-space-8)" }}>
            Only a project lead can publish this plan.
          </p>
        )}
      </main>

      {task && (
        <aside className="it-panel" aria-label="Where this came from">
          <div className="it-row-flex" style={{ justifyContent: "space-between" }}>
            <span className="it-caption">Where this came from</span>
            <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label="Close panel" onClick={() => setSelected(null)}>
              <X {...icon} />
            </button>
          </div>

          {editing ? (
            <TaskEditor
              task={task}
              members={members}
              workstreams={plan.workstreams.map((w) => w.name)}
              currentWorkstream={plan.workstreams.find((w) => w.tasks.some((t) => t.key === task.key))?.name ?? ""}
              onCancel={() => setEditing(false)}
              onSave={(patch, ws) => {
                mutate((p) => {
                  const from = p.workstreams.find((w) => w.tasks.some((t) => t.key === task.key));
                  const t = from?.tasks.find((x) => x.key === task.key);
                  if (!from || !t) return p;
                  Object.assign(t, patch, { edited: true });
                  if (ws && ws !== from.name) {
                    from.tasks = from.tasks.filter((x) => x.key !== task.key);
                    let to = p.workstreams.find((w) => w.name === ws);
                    if (!to) {
                      to = { name: ws, tasks: [] };
                      p.workstreams.push(to);
                    }
                    to.tasks.push(t);
                  }
                  if (patch.owner?.member_id) p.questions.forEach((q) => q.task_key === task.key && q.kind === "owner" && (q.resolved = true));
                  if (patch.due?.date) p.questions.forEach((q) => q.task_key === task.key && q.kind === "due_date" && (q.resolved = true));
                  return p;
                });
                setEditing(false);
              }}
            />
          ) : (
            <>
              <h3 style={{ font: "600 16px/1.35 var(--it-typography-family-sans)", margin: "var(--it-space-2) 0 var(--it-space-3)" }}>{task.title}</h3>
              <div className="it-row-flex" style={{ flexWrap: "wrap", marginBottom: "var(--it-space-3-5)" }}>
                {task.origin === "inferred" ? (
                  <span className="it-tag it-tag--ai">
                    <span className="it-ai-dot" aria-hidden="true" />
                    AI inference
                  </span>
                ) : (
                  <span className="it-tag">Stated in source</span>
                )}
                {task.edited && <span className="it-tag">Edited by you</span>}
                {task.confidence === "needs_confirmation" && !task.confirmed && <span className="it-tag it-tag--attention">Needs confirmation</span>}
                {task.confidence === "unclear" && <span className="it-tag it-tag--attention">Unclear in source</span>}
                {task.confirmed && <span className="it-tag it-tag--success">Confirmed</span>}
              </div>

              <div className="it-panel__quote">
                <div className="it-row-flex it-caption" style={{ marginBottom: "var(--it-space-2)" }}>
                  {sourceOf(task.evidence.source_id)?.kind === "text" ? <ClipboardType {...icon} /> : <FileText {...icon} />}
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {sourceOf(task.evidence.source_id)?.name ?? "Source"} · {task.evidence.locator}
                  </span>
                </div>
                <p className="it-quote">
                  &ldquo;<mark>{task.evidence.quote}</mark>&rdquo;
                </p>
              </div>

              <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-3-5) 0" }}>
                {task.reasoning}
              </p>
              {task.description && (
                <p className="it-body-sm" style={{ margin: "0 0 var(--it-space-3-5)" }}>
                  {task.description}
                </p>
              )}

              <dl className="it-kv">
                <div>
                  <dt>Owner</dt>
                  <dd>
                    {memberName(task.owner.member_id) ? (
                      <>
                        {memberName(task.owner.member_id)}
                        {task.owner.kind === "suggested" && <span className="it-caption"> · suggested</span>}
                      </>
                    ) : (
                      <span style={{ color: "var(--it-semantic-feedback-attention-fg)" }}>{task.owner.name_in_source ? `"${task.owner.name_in_source}" · not matched` : "Unassigned"}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Due</dt>
                  <dd className="it-tnum">
                    {task.due.date ? formatShortDate(task.due.date) : <span style={{ color: "var(--it-semantic-feedback-attention-fg)" }}>{task.due.status === "ambiguous" ? "Unclear" : "Not set"}</span>}
                    {task.due.phrase && <span className="it-caption"> · &ldquo;{task.due.phrase}&rdquo;</span>}
                  </dd>
                </div>
                {task.expected_outcome && (
                  <div>
                    <dt>Done when</dt>
                    <dd>{task.expected_outcome}</dd>
                  </div>
                )}
                {task.depends_on.length > 0 && (
                  <div>
                    <dt>Depends on</dt>
                    <dd>{task.depends_on.map((k) => allTasks.find((t) => t.key === k)?.title ?? k).join(", ")}</dd>
                  </div>
                )}
              </dl>

              <div className="it-row-flex" style={{ marginTop: "var(--it-space-5)" }}>
                {!task.confirmed && (
                  <button className="it-btn it-btn--primary it-btn--sm" onClick={() => confirm(task.key)}>
                    Confirm task
                  </button>
                )}
                <button className="it-btn it-btn--sm" onClick={() => setEditing(true)}>
                  Edit
                </button>
                <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => remove(task.key)}>
                  Remove
                </button>
              </div>
            </>
          )}
        </aside>
      )}

      {dialog && (
        <div className="it-scrim" onClick={() => setDialog(null)}>
          <div className="it-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setDialog(null)}>
            {dialog === "publish" ? (
              <>
                <h2 id="dlg-title" className="it-title3">
                  Publish this plan?
                </h2>
                <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-2) 0 0" }}>
                  {counts.total} tasks will go live for the project.
                  {counts.toConfirm > 0 && ` ${counts.toConfirm} are still AI suggestions you haven't confirmed; publishing accepts them.`}
                  {counts.questions > 0 && ` ${counts.questions} ${counts.questions === 1 ? "question is" : "questions are"} unanswered, so those tasks stay unassigned or undated.`}
                </p>
                <div className="it-dialog__actions">
                  <button className="it-btn" autoFocus onClick={() => setDialog(null)}>
                    Keep reviewing
                  </button>
                  <button className="it-btn it-btn--primary" onClick={doPublish} aria-busy={pending}>
                    {pending && <span className="it-spinner" />}
                    Publish {counts.total} tasks
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 id="dlg-title" className="it-title3">
                  Discard this draft?
                </h2>
                <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-2) 0 0" }}>
                  The draft plan and your edits are discarded. Your sources stay in the project, so you can generate again.
                </p>
                <div className="it-dialog__actions">
                  <button className="it-btn" autoFocus onClick={() => setDialog(null)}>
                    Cancel
                  </button>
                  <button className="it-btn it-btn--danger" onClick={doDiscard} aria-busy={pending}>
                    Discard draft
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="it-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}

function QuestionItem({
  q,
  members,
  onAssign,
  onDate,
  onResolve,
  onShowTask,
}: {
  q: ReviewQuestion;
  members: Member[];
  onAssign: (memberId: string) => void;
  onDate: (date: string) => void;
  onResolve: (reason: string | null) => void;
  onShowTask: () => void;
}) {
  const [mode, setMode] = useState<"idle" | "assign" | "date" | "dismiss">("idle");
  const Icon = q.kind === "due_date" ? CalendarClock : CircleHelp;
  return (
    <div className="it-band__item" style={{ flexWrap: "wrap" }}>
      <Icon {...icon} />
      <span className="it-band__text">
        <b>{q.question}</b> <span className="it-secondary">{q.why}</span>
      </span>
      {mode === "idle" && (
        <>
          {q.kind === "owner" && q.task_key && (
            <button className="it-btn it-btn--sm it-btn--on-surface" onClick={() => setMode("assign")}>
              Assign
            </button>
          )}
          {q.kind === "due_date" && q.task_key && (
            <button className="it-btn it-btn--sm it-btn--on-surface" onClick={() => setMode("date")}>
              Pick date
            </button>
          )}
          {q.kind !== "owner" && q.kind !== "due_date" && (
            <button className="it-btn it-btn--sm it-btn--on-surface" onClick={() => onResolve(null)}>
              Mark answered
            </button>
          )}
          {q.task_key && (
            <button className="it-btn it-btn--sm it-btn--ghost" onClick={onShowTask}>
              Show task
            </button>
          )}
          <button className="it-btn it-btn--sm it-btn--ghost" onClick={() => setMode("dismiss")}>
            Dismiss
          </button>
        </>
      )}
      {mode === "assign" && (
        <span className="it-row-flex">
          <label className="sr-only" htmlFor={`assign-${q.key}`}>
            Owner
          </label>
          <select id={`assign-${q.key}`} className="it-input" style={{ height: 30, width: 200, background: "var(--it-semantic-bg-surface)" }} defaultValue="" onChange={(e) => e.target.value && onAssign(e.target.value)} autoFocus>
            <option value="" disabled>
              Choose a member
            </option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button className="it-btn it-btn--sm it-btn--ghost" onClick={() => setMode("idle")}>
            Cancel
          </button>
        </span>
      )}
      {mode === "date" && (
        <span className="it-row-flex" style={{ flexWrap: "wrap" }}>
          {q.options.filter((o) => /^\d{4}-\d{2}-\d{2}$/.test(o)).map((o) => (
            <button key={o} className="it-btn it-btn--sm it-btn--on-surface it-tnum" onClick={() => onDate(o)}>
              {formatShortDate(o)}
            </button>
          ))}
          <label className="sr-only" htmlFor={`date-${q.key}`}>
            Due date
          </label>
          <input id={`date-${q.key}`} type="date" className="it-input" style={{ height: 30, width: 160, background: "var(--it-semantic-bg-surface)" }} onChange={(e) => e.target.value && onDate(e.target.value)} />
          <button className="it-btn it-btn--sm it-btn--ghost" onClick={() => setMode("idle")}>
            Cancel
          </button>
        </span>
      )}
      {mode === "dismiss" && (
        <span className="it-row-flex" style={{ flexWrap: "wrap" }}>
          <span className="it-caption">Why?</span>
          {["Not needed", "Already handled", "Decide later"].map((r) => (
            <button key={r} className="it-btn it-btn--sm it-btn--on-surface" onClick={() => onResolve(r)}>
              {r}
            </button>
          ))}
          <button className="it-btn it-btn--sm it-btn--ghost" onClick={() => setMode("idle")}>
            Cancel
          </button>
        </span>
      )}
    </div>
  );
}

function TaskEditor({
  task,
  members,
  workstreams,
  currentWorkstream,
  onCancel,
  onSave,
}: {
  task: ReviewTask;
  members: Member[];
  workstreams: string[];
  currentWorkstream: string;
  onCancel: () => void;
  onSave: (patch: Partial<ReviewTask>, workstream: string) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [owner, setOwner] = useState(task.owner.member_id ?? "");
  const [due, setDue] = useState(task.due.date ?? "");
  const [ws, setWs] = useState(currentWorkstream);
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="it-stack"
      style={{ gap: "var(--it-space-4)", marginTop: "var(--it-space-3)" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return setErr("Give the task a title.");
        onSave(
          {
            title: title.trim(),
            owner: { ...task.owner, member_id: owner || null, kind: owner ? (owner === task.owner.member_id ? task.owner.kind : "explicit") : "none" },
            due: due ? { ...task.due, date: due, status: due === task.due.date ? task.due.status : "explicit", options: [] } : { ...task.due, date: null, status: "none", options: [] },
          },
          ws,
        );
      }}
    >
      <label className="it-field">
        <span className="it-field__label">Title</span>
        <input className="it-input" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!err} autoFocus />
        {err && <span className="it-field__error">{err}</span>}
      </label>
      <label className="it-field">
        <span className="it-field__label">Owner</span>
        <select className="it-input" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label className="it-field">
        <span className="it-field__label">Due date</span>
        <input className="it-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </label>
      <label className="it-field">
        <span className="it-field__label">Workstream</span>
        <select className="it-input" value={ws} onChange={(e) => setWs(e.target.value)}>
          {workstreams.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      </label>
      <div className="it-row-flex">
        <button className="it-btn it-btn--primary it-btn--sm" type="submit">
          Save changes
        </button>
        <button className="it-btn it-btn--ghost it-btn--sm" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
