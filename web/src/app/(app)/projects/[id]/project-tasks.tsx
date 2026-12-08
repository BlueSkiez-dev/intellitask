"use client";

import { useEffect, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X, FileText, ArrowRightLeft, CalendarClock, UserRound, Sparkles, Check, CircleCheck, Pencil, Trash2 } from "lucide-react";
import { StatusRing, Avatar, formatShortDate, STATUS_LABEL, type TaskStatus } from "@/components/status";
import { StatusMenu } from "@/components/status-menu";
import { TaskOwner } from "./task-owner";
import { CommentComposer } from "./comment-composer";
import { TaskCollaborators, CollaboratorStack } from "./task-collaborators";
import { setTaskStatus, setTaskFields, getTaskDetail, deleteComment, approveCompletion, requestChanges, editTaskText, deleteTask, type TaskDetail } from "./actions";

type Member = { id: string; name: string };
type Task = { id: string; title: string; status: TaskStatus; owner_id: string | null; due_date: string | null; start_date: string | null; is_milestone: boolean; workstream_id: string | null; status_reason: string | null; collaborator_ids: string[] };
type Workstream = { id: string; name: string };

const icon = { size: 14, strokeWidth: 1.5, "aria-hidden": true } as const;

export function ProjectTasks(props: {
  projectId: string;
  workstreams: Workstream[];
  tasks: Task[];
  members: Member[];
  projectMemberIds: string[];
  canEdit: boolean;
  today: string;
  me: string;
}) {
  const { projectId, workstreams, tasks, members, projectMemberIds, canEdit, today, me } = props;
  const router = useRouter();
  // The open task lives in the address (?task=), so links from notifications, My Focus and the Timeline always open it,
  // even when this page was already open. Changing it uses the history API, which doesn't reload the page.
  const selected = useSearchParams().get("task");
  const setSelected = (id: string | null) => {
    const params = new URLSearchParams(window.location.search);
    if (id) params.set("task", id);
    else params.delete("task");
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };
  const [optimistic, setOptimistic] = useOptimistic(tasks, (state, patch: { id: string; status: TaskStatus }) => state.map((t) => (t.id === patch.id ? { ...t, status: patch.status } : t)));
  const [, start] = useTransition();
  const [reasonFor, setReasonFor] = useState<{ id: string; status: "waiting" | "blocked" } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  // Deleted tasks disappear at once, before the refreshed list arrives.
  const [removed, setRemoved] = useState<string[]>([]);
  const visible = optimistic.filter((t) => !removed.includes(t.id));

  // Arriving from a link: bring the task's row into view too.
  useEffect(() => {
    if (selected) document.getElementById(`task-row-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  // Completing a task other people are on needs their approval (migration 0014).
  const needsApproval = (t: Task) => [t.owner_id, ...t.collaborator_ids].some((id) => id && id !== me);

  function changeStatus(t: Task, s: TaskStatus) {
    if (s === "waiting" || s === "blocked") {
      // Waiting and Blocked ask for a reason first (PRD TSK-03); the panel collects it.
      setSelected(t.id);
      setReasonFor({ id: t.id, status: s });
      return;
    }
    start(async () => {
      setOptimistic({ id: t.id, status: s === "completed" && needsApproval(t) ? "pending_approval" : s });
      await setTaskStatus(projectId, t.id, s);
      setRefreshKey((k) => k + 1);
      router.refresh();
    });
  }

  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? null;
  const selectedTask = visible.find((t) => t.id === selected) ?? null;

  return (
    <div style={{ display: "flex", alignItems: "flex-start" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {workstreams.map((w) => {
          const wt = visible.filter((t) => t.workstream_id === w.id);
          const done = wt.filter((t) => t.status === "completed").length;
          return (
            <section key={w.id} className="it-ws-section" aria-labelledby={`ws-${w.id}`}>
              <h2 id={`ws-${w.id}`} className="it-title2">
                {w.name}
              </h2>
              <p className="it-ws-meta">
                {wt.length} tasks · {done} completed
              </p>
              <div role="listbox" aria-label={`${w.name} tasks`}>
                {wt.map((t) => {
                  const overdue = !!t.due_date && t.due_date < today && t.status !== "completed" && t.status !== "cancelled";
                  return (
                    <div
                      key={t.id}
                      id={`task-row-${t.id}`}
                      role="option"
                      tabIndex={0}
                      aria-selected={selected === t.id}
                      className={`it-row${t.status === "completed" ? " it-row--done" : ""}${t.status === "cancelled" ? " it-row--cancelled" : ""}`}
                      onClick={() => setSelected(t.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") setSelected(t.id);
                      }}
                    >
                      <StatusMenu status={t.status} disabled={!canEdit} needsApproval={needsApproval(t)} onSelect={(s) => changeStatus(t, s)} />
                      <span className="it-row__title">{t.title}</span>
                      {t.is_milestone && <span className="it-tag">Milestone</span>}
                      {(t.status === "blocked" || t.status === "waiting") && t.status_reason && (
                        <span className="it-tag it-tag--attention" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }} title={t.status_reason}>
                          {t.status_reason}
                        </span>
                      )}
                      <CollaboratorStack ids={t.collaborator_ids} members={members} />
                      <TaskOwner projectId={projectId} taskId={t.id} ownerId={t.owner_id} members={members} canEdit={canEdit} />
                      <span className={`it-row__date${overdue ? " it-row__date--overdue" : ""}`}>
                        {overdue && <span aria-hidden="true">● </span>}
                        {formatShortDate(t.due_date)}
                        {overdue && <span className="sr-only"> (overdue)</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {selectedTask && (
        <TaskPanel
          key={selectedTask.id}
          projectId={projectId}
          task={selectedTask}
          members={members}
          projectMemberIds={projectMemberIds}
          canEdit={canEdit}
          ownerName={nameOf(selectedTask.owner_id)}
          refreshKey={refreshKey}
          me={me}
          needsApproval={needsApproval(selectedTask)}
          askReason={reasonFor?.id === selectedTask.id ? reasonFor.status : null}
          onReasonDone={() => setReasonFor(null)}
          onStatus={(s) => changeStatus(selectedTask, s)}
          onClose={() => {
            setSelected(null);
            setReasonFor(null);
          }}
          onChanged={() => {
            setRefreshKey((k) => k + 1);
            router.refresh();
          }}
          onDeleted={() => {
            setRemoved((ids) => [...ids, selectedTask.id]);
            setSelected(null);
            setReasonFor(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function TaskPanel(props: {
  projectId: string;
  task: Task;
  members: Member[];
  projectMemberIds: string[];
  canEdit: boolean;
  ownerName: string | null;
  refreshKey: number;
  askReason: "waiting" | "blocked" | null;
  onReasonDone: () => void;
  onStatus: (s: TaskStatus) => void;
  onClose: () => void;
  onChanged: () => void;
  onDeleted: () => void;
  me: string;
  needsApproval: boolean;
}) {
  const { me, projectId, task, members, projectMemberIds, canEdit, refreshKey, askReason, onReasonDone, onStatus, onClose, onChanged, onDeleted, needsApproval } = props;
  const resize = usePanelWidth();
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // Editing the title and description, and deleting the task.
  const [editing, setEditing] = useState<{ title: string; description: string } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getTaskDetail(projectId, task.id).then((d) => live && setDetail(d));
    return () => {
      live = false;
    };
  }, [projectId, task.id, refreshKey]);

  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? "Someone";
  const d = detail?.task;
  // Shows a just-saved title until the refreshed list catches up.
  const title = savedTitle && savedTitle !== task.title ? savedTitle : task.title;

  const startEditing = () => {
    setEditError(null);
    setConfirmDelete(false);
    setEditing({ title, description: d?.description ?? "" });
  };
  const saveEdit = () => {
    if (!editing) return;
    start(async () => {
      const res = await editTaskText(projectId, task.id, editing.title, editing.description);
      if (!res.ok) {
        setEditError(res.error ?? "Couldn't save.");
        return;
      }
      setSavedTitle(editing.title.trim());
      setEditing(null);
      onChanged();
    });
  };

  return (
    <aside className="it-panel it-panel--task" aria-label="Task details" style={{ "--it-panel-w": `${resize.width}px` } as React.CSSProperties}>
      <div
        className="it-panel__resize"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize task panel"
        aria-valuenow={resize.width}
        aria-valuemin={PANEL_MIN}
        aria-valuemax={PANEL_MAX}
        tabIndex={0}
        title="Drag to resize. Double-click to reset."
        onPointerDown={resize.onPointerDown}
        onKeyDown={resize.onKeyDown}
        onDoubleClick={resize.reset}
      />
      <div className="it-row-flex" style={{ justifyContent: "space-between" }}>
        <span className="it-caption">Task</span>
        <span className="it-row-flex" style={{ gap: "var(--it-space-1)" }}>
          {canEdit && !editing && (
            <>
              <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label="Edit title and description" title="Edit title and description" onClick={startEditing}>
                <Pencil size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <button
                className="it-btn it-btn--ghost it-btn--icon it-btn--sm"
                aria-label="Delete task"
                title="Delete task"
                aria-expanded={confirmDelete}
                onClick={() => {
                  setDeleteError(null);
                  setConfirmDelete((v) => !v);
                }}
              >
                <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </>
          )}
          <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label="Close task" onClick={onClose}>
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </span>
      </div>

      {confirmDelete && (
        <div className="it-task-delete" role="alert">
          <span>
            Delete &ldquo;{title}&rdquo;? Its comments and history go with it. This can&apos;t be undone.
          </span>
          {deleteError && <span className="it-field__error">{deleteError}</span>}
          <span className="it-row-flex">
            <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => setConfirmDelete(false)} disabled={saving}>
              Cancel
            </button>
            <button
              className="it-btn it-btn--danger it-btn--sm"
              disabled={saving}
              aria-busy={saving}
              onClick={() =>
                start(async () => {
                  const res = await deleteTask(projectId, task.id);
                  if (!res.ok) {
                    setDeleteError(res.error ?? "Couldn't delete the task.");
                    return;
                  }
                  onDeleted();
                })
              }
            >
              Delete task
            </button>
          </span>
        </div>
      )}

      {editing ? (
        <form
          className="it-stack it-task-edit"
          onSubmit={(e) => {
            e.preventDefault();
            saveEdit();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(null);
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveEdit();
          }}
        >
          <label className="it-field">
            <span className="it-field__label">Title</span>
            <input className="it-input" value={editing.title} maxLength={300} autoFocus onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          </label>
          <label className="it-field">
            <span className="it-field__label">Description</span>
            <textarea
              className="it-input"
              style={{ minHeight: 120 }}
              value={editing.description}
              maxLength={10000}
              placeholder="What this task involves, and anything people should know"
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            />
          </label>
          {editError && <span className="it-field__error">{editError}</span>}
          <div className="it-row-flex">
            <button className="it-btn it-btn--primary it-btn--sm" type="submit" disabled={saving || !editing.title.trim()} aria-busy={saving}>
              Save
            </button>
            <button className="it-btn it-btn--ghost it-btn--sm" type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <h2 style={{ font: "600 17px/1.35 var(--it-typography-family-sans)", margin: "var(--it-space-2) 0 var(--it-space-3)" }}>{title}</h2>
      )}

      <div className="it-row-flex" style={{ flexWrap: "wrap", marginBottom: "var(--it-space-4)" }}>
        <span className="it-row-flex" style={{ gap: "var(--it-space-1-5)" }}>
          <StatusMenu status={task.status} disabled={!canEdit} needsApproval={needsApproval} onSelect={onStatus} />
          <span className="it-body-sm">{STATUS_LABEL[task.status]}</span>
        </span>
        {d?.origin === "ai_inferred" && (
          <span className="it-tag it-tag--ai">
            <span className="it-ai-dot" aria-hidden="true" />
            From AI plan
          </span>
        )}
      </div>

      {askReason && (
        <form
          className="it-card it-card--sunken it-stack"
          style={{ marginBottom: "var(--it-space-4)" }}
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              await setTaskStatus(projectId, task.id, askReason, reason);
              setReason("");
              onReasonDone();
              onChanged();
            });
          }}
        >
          <label className="it-field">
            <span className="it-field__label">{askReason === "blocked" ? "What's blocking it?" : "What is it waiting on?"}</span>
            <textarea
              className="it-input"
              style={{ minHeight: 64, background: "var(--it-semantic-bg-surface)" }}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={askReason === "blocked" ? "Venue hasn't confirmed availability" : "Waiting for Priya's licensing answer"}
              autoFocus
            />
          </label>
          <div className="it-row-flex">
            <button className="it-btn it-btn--primary it-btn--sm" type="submit" aria-busy={saving}>
              Mark {askReason === "blocked" ? "Blocked" : "Waiting"}
            </button>
            <button className="it-btn it-btn--ghost it-btn--sm" type="button" onClick={onReasonDone}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {(task.status === "blocked" || task.status === "waiting") && task.status_reason && !askReason && (
        <p className="it-reason" style={{ margin: "0 0 var(--it-space-4)" }}>
          <b>{task.status === "blocked" ? "Blocked:" : "Waiting on:"}</b> {task.status_reason}
        </p>
      )}

      {task.status === "pending_approval" && detail && (
        <ApprovalCard projectId={projectId} taskId={task.id} detail={detail} me={me} nameOf={nameOf} members={members} onChanged={onChanged} />
      )}

      {(task.status === "completed" || task.status === "pending_approval") && canEdit && (
        <label className="it-field" style={{ marginBottom: "var(--it-space-4)" }}>
          <span className="it-field__label">Completion note (optional)</span>
          <textarea
            className="it-input"
            style={{ minHeight: 64 }}
            value={note ?? d?.completion_note ?? ""}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== null && setTaskFields(projectId, task.id, { completion_note: note }).then(onChanged)}
            placeholder="What was delivered, and where to find it"
          />
        </label>
      )}

      <dl className="it-kv" style={{ marginBottom: "var(--it-space-5)" }}>
        <div>
          <dt>Owner</dt>
          <dd>
            <TaskOwner projectId={projectId} taskId={task.id} ownerId={task.owner_id} members={members} canEdit={canEdit} />
          </dd>
        </div>
        <div>
          <dt>Collaborators</dt>
          <dd>
            <TaskCollaborators projectId={projectId} taskId={task.id} ownerId={task.owner_id} ids={task.collaborator_ids} members={members} canEdit={canEdit} onChanged={onChanged} />
          </dd>
        </div>
        <div>
          <dt>Start</dt>
          <dd>
            {canEdit ? (
              <input
                type="date"
                className="it-input"
                aria-label="Start date"
                style={{ height: 30, width: 150, padding: "0 var(--it-space-2)" }}
                defaultValue={task.start_date ?? ""}
                max={task.due_date ?? undefined}
                onChange={(e) => setTaskFields(projectId, task.id, { start_date: e.target.value || null }).then(onChanged)}
              />
            ) : (
              formatShortDate(task.start_date) || "Not set"
            )}
          </dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>
            {canEdit ? (
              <input
                type="date"
                className="it-input"
                aria-label="Due date"
                style={{ height: 30, width: 150, padding: "0 var(--it-space-2)" }}
                defaultValue={task.due_date ?? ""}
                onChange={(e) => setTaskFields(projectId, task.id, { due_date: e.target.value || null }).then(onChanged)}
              />
            ) : (
              formatShortDate(task.due_date) || "Not set"
            )}
          </dd>
        </div>
        <div>
          <dt>Milestone</dt>
          <dd>
            {canEdit ? (
              <label className="it-row-flex" style={{ gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  defaultChecked={task.is_milestone}
                  onChange={(e) => setTaskFields(projectId, task.id, { is_milestone: e.target.checked }).then(onChanged)}
                />
                <span className="it-body-sm">Show as a milestone</span>
              </label>
            ) : task.is_milestone ? (
              "Yes"
            ) : (
              "No"
            )}
          </dd>
        </div>
        {d?.expected_outcome && (
          <div>
            <dt>Done when</dt>
            <dd>{d.expected_outcome}</dd>
          </div>
        )}
        {d && d.depends_on.length > 0 && (
          <div>
            <dt>Depends on</dt>
            <dd style={{ display: "grid", gap: 4, justifyItems: "end" }}>
              {d.depends_on.map((p) => (
                <span key={p.id} className="it-row-flex" style={{ gap: 6 }}>
                  <StatusRing status={p.status} />
                  {p.title}
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {!editing && d?.description && <p className="it-body-sm it-task-desc">{linkify(d.description, "desc")}</p>}
      {!editing && d && !d.description && canEdit && (
        <button className="it-btn it-btn--ghost it-btn--sm it-task-desc-add" onClick={startEditing}>
          <Pencil {...icon} />
          Add a description
        </button>
      )}

      {d?.source_quote && (
        <div className="it-panel__quote" style={{ marginBottom: "var(--it-space-5)" }}>
          <div className="it-row-flex it-caption" style={{ marginBottom: "var(--it-space-2)" }}>
            <FileText {...icon} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {d.source_name ?? "Source"}
              {d.source_locator ? ` · ${d.source_locator}` : ""}
            </span>
          </div>
          <p className="it-quote">&ldquo;{d.source_quote}&rdquo;</p>
        </div>
      )}

      <h3 className="it-label" style={{ margin: "0 0 var(--it-space-3)" }}>
        Activity
      </h3>
      <div className="it-thread" style={{ marginBottom: "var(--it-space-4)" }}>
        {!detail && <span className="it-caption">Loading…</span>}
        {detail?.timeline.length === 0 && <span className="it-caption">No activity yet.</span>}
        {detail?.timeline.map((item) =>
          item.kind === "comment" ? (
            <div key={item.id} className="it-comment">
              <Avatar id={item.author ?? "x"} name={nameOf(item.author)} />
              <div className="it-comment__body">
                <div className="it-caption it-comment__meta">
                  <span>
                    <b style={{ color: "var(--it-semantic-text-primary)", fontWeight: 600 }}>{nameOf(item.author)}</b> · {timeAgo(item.at)}
                    {item.edited && " · edited"}
                  </span>
                  {item.author === me && editingId !== item.id && confirmId !== item.id && (
                    <span className="it-comment__actions">
                      <button className="it-btn it-btn--ghost it-btn--xs" onClick={() => setEditingId(item.id)}>
                        Edit
                      </button>
                      <button className="it-btn it-btn--ghost it-btn--xs" onClick={() => setConfirmId(item.id)}>
                        Delete
                      </button>
                    </span>
                  )}
                </div>
                {editingId === item.id ? (
                  <CommentComposer
                    projectId={projectId}
                    taskId={task.id}
                    members={members.filter((m) => projectMemberIds.includes(m.id))}
                    edit={{ commentId: item.id, body: item.body }}
                    onCancel={() => setEditingId(null)}
                    onPosted={() => {
                      setEditingId(null);
                      onChanged();
                    }}
                  />
                ) : (
                  <p className="it-comment__text">{renderCommentBody(item.body, members)}</p>
                )}
                {confirmId === item.id && (
                  <div className="it-comment__confirm" role="alert">
                    <span>Delete this comment? This can&apos;t be undone.</span>
                    <span className="it-row-flex">
                      <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => setConfirmId(null)} disabled={saving}>
                        Cancel
                      </button>
                      <button
                        className="it-btn it-btn--danger it-btn--sm"
                        disabled={saving}
                        onClick={() =>
                          start(async () => {
                            await deleteComment(projectId, item.id);
                            setConfirmId(null);
                            onChanged();
                          })
                        }
                      >
                        Delete
                      </button>
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div key={item.id} className="it-event">
              {eventIcon(item.type)}
              <span>
                {item.actorKind === "ai" ? "AI" : nameOf(item.actor)} {describeEvent(item.type, item.payload, nameOf)} · {timeAgo(item.at)}
              </span>
            </div>
          ),
        )}
      </div>

      {canEdit && <CommentComposer projectId={projectId} taskId={task.id} members={members.filter((m) => projectMemberIds.includes(m.id))} onPosted={onChanged} />}
    </aside>
  );
}

function eventIcon(type: string) {
  if (type === "task_assigned" || type.startsWith("task_collaborator_")) return <UserRound {...icon} />;
  if (type === "task_due_changed" || type === "task_start_changed" || type === "task_milestone_changed") return <CalendarClock {...icon} />;
  if (type === "task_status_changed" || type === "task_completion_changes_requested") return <ArrowRightLeft {...icon} />;
  if (type === "task_completion_approved") return <CircleCheck {...icon} />;
  if (type === "task_renamed" || type === "task_description_changed") return <Pencil {...icon} />;
  return <Sparkles {...icon} />;
}

/** Who's approved a task marked as completed, with Approve / Request changes for people still to decide (migration 0014). */
function ApprovalCard(props: { projectId: string; taskId: string; detail: TaskDetail; me: string; members: Member[]; nameOf: (id: string | null) => string; onChanged: () => void }) {
  const { projectId, taskId, detail, me, nameOf, onChanged } = props;
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const approvals = detail.approvals;
  const done = approvals.filter((a) => a.approved_at).length;
  const mine = approvals.find((a) => a.user_id === me);
  const requester = detail.task.approval_requested_by;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Something went wrong.");
      else {
        setAsking(false);
        setReason("");
      }
      onChanged();
    });

  return (
    <section className="it-approval" aria-label="Approval">
      <div className="it-approval__head">
        <b>Waiting for approval</b>
        <span className="it-caption">
          {done} of {approvals.length} approved
        </span>
      </div>
      <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-1) 0 var(--it-space-3)" }}>
        {requester === me ? "You" : nameOf(requester)} marked this as completed. It&apos;s completed once everyone else on the task approves.
      </p>
      <ul className="it-approval__list">
        {approvals.map((a) => (
          <li key={a.user_id}>
            <Avatar id={a.user_id} name={nameOf(a.user_id)} />
            <span className="it-approval__name">{a.user_id === me ? "You" : nameOf(a.user_id)}</span>
            {a.approved_at ? (
              <span className="it-approval__state it-approval__state--done">
                <Check size={14} strokeWidth={1.75} aria-hidden="true" /> Approved
              </span>
            ) : (
              <span className="it-approval__state">Waiting</span>
            )}
          </li>
        ))}
      </ul>

      {mine && !mine.approved_at && !asking && (
        <div className="it-row-flex" style={{ marginTop: "var(--it-space-3)" }}>
          <button className="it-btn it-btn--primary it-btn--sm" disabled={busy} aria-busy={busy} onClick={() => run(() => approveCompletion(projectId, taskId))}>
            <Check size={14} strokeWidth={1.75} aria-hidden="true" />
            Approve
          </button>
          <button className="it-btn it-btn--ghost it-btn--sm" disabled={busy} onClick={() => setAsking(true)}>
            Request changes
          </button>
        </div>
      )}
      {mine && asking && (
        <form
          className="it-stack"
          style={{ marginTop: "var(--it-space-3)" }}
          onSubmit={(e) => {
            e.preventDefault();
            run(() => requestChanges(projectId, taskId, reason));
          }}
        >
          <label className="it-field">
            <span className="it-field__label">What needs to change?</span>
            <textarea className="it-input" style={{ minHeight: 64, background: "var(--it-semantic-bg-surface)" }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="The receipt isn't attached yet" autoFocus />
          </label>
          <div className="it-row-flex">
            <button className="it-btn it-btn--primary it-btn--sm" type="submit" disabled={busy || !reason.trim()} aria-busy={busy}>
              Send back to In Motion
            </button>
            <button className="it-btn it-btn--ghost it-btn--sm" type="button" onClick={() => setAsking(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {requester === me && <p className="it-caption" style={{ margin: "var(--it-space-3) 0 0" }}>To withdraw, change the status.</p>}
      {error && (
        <p className="it-caption" role="alert" style={{ color: "var(--it-semantic-feedback-danger-fg)", margin: "var(--it-space-2) 0 0" }}>
          {error}
        </p>
      )}
    </section>
  );
}

// Task panel width: dragged from its left edge, remembered per browser (design system layout.taskPanel*).
const PANEL_DEFAULT = 480;
const PANEL_MIN = 360;
const PANEL_MAX = 960;
const PANEL_KEY = "it-task-panel-width";
const panelListeners = new Set<() => void>();
const clampWidth = (w: number) => Math.round(Math.min(Math.max(w, PANEL_MIN), Math.min(PANEL_MAX, typeof window === "undefined" ? PANEL_MAX : window.innerWidth * 0.7)));
const readWidth = () => {
  const v = Number(window.localStorage.getItem(PANEL_KEY));
  return v ? clampWidth(v) : PANEL_DEFAULT;
};
const saveWidth = (w: number) => {
  window.localStorage.setItem(PANEL_KEY, String(w));
  panelListeners.forEach((l) => l());
};

function usePanelWidth() {
  const stored = useSyncExternalStore(
    (l) => {
      panelListeners.add(l);
      return () => panelListeners.delete(l);
    },
    readWidth,
    () => PANEL_DEFAULT,
  );
  const [dragging, setDragging] = useState<number | null>(null);
  const start = useRef<{ x: number; w: number } | null>(null);
  const width = dragging ?? stored;

  return {
    width,
    onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
      e.preventDefault();
      start.current = { x: e.clientX, w: width };
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      let last = width;
      const move = (ev: PointerEvent) => {
        if (!start.current) return;
        last = clampWidth(start.current.w + (start.current.x - ev.clientX));
        setDragging(last);
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        start.current = null;
        saveWidth(last);
        setDragging(null);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    },
    onKeyDown(e: React.KeyboardEvent) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        saveWidth(clampWidth(width + (e.key === "ArrowLeft" ? 32 : -32)));
      }
    },
    reset() {
      saveWidth(PANEL_DEFAULT);
    },
  };
}

function describeEvent(type: string, p: Record<string, unknown>, nameOf: (id: string | null) => string) {
  const statusName = (s: unknown) => STATUS_LABEL[(s as TaskStatus) ?? "ready"] ?? String(s);
  switch (type) {
    case "task_assigned":
      return p.to ? `assigned ${nameOf(p.to as string)}` : "removed the owner";
    case "task_collaborator_added":
      return `added ${nameOf(p.user_id as string)} as a collaborator`;
    case "task_collaborator_removed":
      return `removed ${nameOf(p.user_id as string)} as a collaborator`;
    case "task_status_changed":
      if (p.to === "pending_approval") return "marked it as completed, pending approval";
      return `moved it to ${statusName(p.to)}${p.reason ? `: ${p.reason}` : ""}`;
    case "task_completion_approved":
      return "approved it";
    case "task_completion_changes_requested":
      return `requested changes${p.reason ? `: ${p.reason}` : ""}`;
    case "task_due_changed":
      return p.to ? `set the due date to ${formatShortDate(p.to as string)}` : "cleared the due date";
    case "task_start_changed":
      return p.to ? `set the start date to ${formatShortDate(p.to as string)}` : "cleared the start date";
    case "task_milestone_changed":
      return p.to ? "marked it as a milestone" : "unmarked it as a milestone";
    case "task_renamed":
      return `renamed it from “${p.from}”`;
    case "task_description_changed":
      return p.cleared ? "removed the description" : "edited the description";
    default:
      return type.replace(/_/g, " ");
  }
}

// Web addresses in comments: http(s):// or www., ending before trailing punctuation.
const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"]+[^\s<>".,:;!?'")\]])/gi;

/** Links open in a new tab, with no access back to Intellitask (noopener). Only web addresses become links. */
function linkify(text: string, key: string) {
  return text.split(URL_RE).map((part, i) => {
    if (i % 2 === 0) return part;
    const href = /^https?:\/\//i.test(part) ? part : `https://${part}`;
    return (
      <a key={`${key}-${i}`} href={href} target="_blank" rel="noopener noreferrer" className="it-comment__link">
        {part}
      </a>
    );
  });
}

function renderCommentBody(body: string, members: Member[]) {
  const names = members.map((m) => m.name).sort((a, b) => b.length - a.length);
  if (!names.length) return linkify(body, "t");
  const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}))`, "g");
  return body.split(re).map((part, i) =>
    part.startsWith("@") && names.includes(part.slice(1)) ? (
      <span key={i} className="it-mention">
        {part}
      </span>
    ) : (
      linkify(part, String(i))
    ),
  );
}

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
