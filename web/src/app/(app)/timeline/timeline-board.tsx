"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, StatusRing, STATUS_LABEL, formatShortDate, type TaskStatus } from "@/components/status";
import { setTaskDates } from "../projects/[id]/actions";

export type TimelineTask = {
  id: string;
  title: string;
  status: TaskStatus;
  ownerId: string | null;
  start: string | null;
  due: string | null;
  milestone: boolean;
  workstreamId: string | null;
};
type Dep = { from: string; to: string };
type Zoom = "weeks" | "months";

const DAY = 86_400_000;
const GROUP = 36;
const ROW = 44;
const DAY_W: Record<Zoom, number> = { weeks: 16, months: 5 };

const dayNum = (iso: string) => Math.floor(Date.parse(iso + "T00:00:00Z") / DAY);
const isoOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const closed = (s: TaskStatus) => s === "completed" || s === "cancelled";
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Where a task sits: a bar needs both dates; one date makes a dot (or a diamond for milestones). */
function span(t: { start: string | null; due: string | null }) {
  if (!t.start && !t.due) return null;
  const s = dayNum(t.start ?? t.due!);
  const e = dayNum(t.due ?? t.start!);
  return { s: Math.min(s, e), e: Math.max(s, e), single: !t.start || !t.due };
}

export function TimelineBoard(props: {
  projectId: string;
  projectName: string;
  workstreams: { id: string; name: string }[];
  tasks: TimelineTask[];
  deps: Dep[];
  members: { id: string; name: string }[];
  canEdit: boolean;
  today: string;
}) {
  const { projectId, projectName, workstreams, deps, members, canEdit, today } = props;
  const router = useRouter();
  const [zoom, setZoom] = useState<Zoom>("weeks");
  const [open, setOpen] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, { start: string | null; due: string | null }>>({});
  const [baseTasks, setBaseTasks] = useState(props.tasks);
  const [preview, setPreview] = useState<{ id: string; start: string | null; due: string | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; mode: "move" | "end"; x0: number; start: string | null; due: string | null; moved: boolean } | null>(null);

  // Fresh server data replaces local edits (React's "adjust state when a prop changes" pattern).
  if (baseTasks !== props.tasks) {
    setBaseTasks(props.tasks);
    setOverrides({});
  }

  const tasks = useMemo(
    () =>
      props.tasks.map((t) => {
        const o = preview?.id === t.id ? preview : overrides[t.id];
        return o ? { ...t, start: o.start, due: o.due } : t;
      }),
    [props.tasks, overrides, preview],
  );
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? null;
  const todayN = dayNum(today);
  const dayW = DAY_W[zoom];

  // ---- Derived schedule facts ----
  const dated = tasks.filter((t) => span(t));
  const undated = tasks.filter((t) => !span(t));
  const overdue = (t: TimelineTask) => !!t.due && t.due < today && !closed(t.status);
  const conflicts = deps
    .map((d) => ({ ...d, p: byId.get(d.from), s: byId.get(d.to) }))
    .filter((d) => {
      if (!d.p || !d.s || d.s.status === "cancelled" || d.p.status === "cancelled") return false;
      const ps = span(d.p);
      const ss = span(d.s);
      return !!ps && !!ss && ss.s < ps.e;
    });
  const conflictFor = (id: string) => conflicts.filter((c) => c.to === id || c.from === id);
  const overdueCount = dated.filter(overdue).length;
  const conflictTaskIds = new Set(conflicts.map((c) => c.to));

  // ---- Range: whole weeks from Monday, padded around today and every date ----
  const spans = dated.map((t) => span(t)!);
  const minN = Math.min(todayN - 7, ...spans.map((s) => s.s)) - 3;
  const maxN = Math.max(todayN + 35, ...spans.map((s) => s.e)) + 10;
  const startN = minN - ((minN + 3) % 7); // 1970-01-01 was a Thursday; +3 makes Monday = 0
  const days = Math.max(42, Math.ceil((maxN - startN) / 7) * 7);
  const width = days * dayW;
  const x = (n: number) => (n - startN) * dayW;

  // ---- Rows ----
  type Row = { kind: "group"; label: string } | { kind: "task"; task: TimelineTask };
  const rows: Row[] = [];
  const groups = [...workstreams, { id: "__none", name: "Other" }];
  for (const w of groups) {
    const list = dated.filter((t) => (w.id === "__none" ? !t.workstreamId || !workstreams.some((x) => x.id === t.workstreamId) : t.workstreamId === w.id));
    if (!list.length) continue;
    rows.push({ kind: "group", label: w.name });
    for (const t of list) rows.push({ kind: "task", task: t });
  }
  const rowY = new Map<string, number>();
  let y = 0;
  for (const r of rows) {
    if (r.kind === "task") rowY.set(r.task.id, y + ROW / 2);
    y += r.kind === "group" ? GROUP : ROW;
  }
  const height = Math.max(y, 240);

  // ---- Header ticks ----
  const ticks: { n: number; label: string }[] = [];
  if (zoom === "weeks") {
    for (let n = startN; n < startN + days; n += 7) ticks.push({ n, label: formatShortDate(isoOf(n)) });
  } else {
    for (let n = startN; n < startN + days; n++) {
      const d = new Date(n * DAY);
      if (d.getUTCDate() === 1 || n === startN) ticks.push({ n, label: d.toLocaleDateString("en-GB", { month: "short", year: n === startN || d.getUTCMonth() === 0 ? "numeric" : undefined, timeZone: "UTC" }) });
    }
  }

  // Open on today.
  useEffect(() => {
    scrollRef.current?.scrollTo({ left: Math.max(0, (todayN - startN - 10) * DAY_W[zoom]) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  function scrollToToday() {
    scrollRef.current?.scrollTo({ left: Math.max(0, x(todayN) - 160), behavior: "smooth" });
  }

  function commit(id: string, start: string | null, due: string | null) {
    setOverrides((o) => ({ ...o, [id]: { start, due } }));
    startTransition(async () => {
      const r = await setTaskDates(projectId, id, start, due);
      if (!r.ok) {
        setOverrides((o) => {
          const n = { ...o };
          delete n[id];
          return n;
        });
        setToast(r.error ?? "Couldn't change the dates.");
        setTimeout(() => setToast(null), 4000);
      }
      router.refresh();
    });
  }

  // ---- Dragging: the body moves both dates, the right edge moves the due date ----
  function onPointerDown(e: React.PointerEvent, t: TimelineTask, mode: "move" | "end") {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (canEdit) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id: t.id, mode, x0: e.clientX, start: t.start, due: t.due, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !canEdit) return;
    const delta = Math.round((e.clientX - d.x0) / dayW);
    if (delta === 0 && !d.moved) return;
    d.moved = true;
    const shift = (v: string | null) => (v ? isoOf(dayNum(v) + delta) : null);
    if (d.mode === "move") setPreview({ id: d.id, start: shift(d.start), due: shift(d.due) });
    else {
      const due = shift(d.due);
      const clamped = d.start && due && due < d.start ? d.start : due;
      setPreview({ id: d.id, start: d.start, due: clamped });
    }
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      setPreview(null);
      setOpen((o) => (o === d.id ? null : d.id));
      return;
    }
    const p = preview;
    setPreview(null);
    if (p && (p.start !== d.start || p.due !== d.due)) commit(d.id, p.start, p.due);
  }

  function flagFor(t: TimelineTask) {
    if (overdue(t)) {
      const late = todayN - dayNum(t.due!);
      return { tone: "danger", text: `Overdue ${plural(late, "day")}` };
    }
    const c = conflicts.find((c) => c.to === t.id);
    if (c?.p) return { tone: "attention", text: `Starts before ${c.p.title} is due` };
    const sp = span(t)!;
    if (t.milestone || sp.single) return { tone: "", text: formatShortDate(t.due ?? t.start) };
    return null;
  }

  const openTask = open ? byId.get(open) : null;

  return (
    <div className="it-tl">
      <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-1) 0 var(--it-space-4)" }}>
        {projectName} · {plural(dated.filter((t) => !t.milestone).length, "dated task")}
        {dated.some((t) => t.milestone) ? `, ${plural(dated.filter((t) => t.milestone).length, "milestone")}` : ""}
      </p>

      <div className="it-row-flex it-tl__bar">
        {overdueCount > 0 && (
          <button className="it-tag it-tag--danger" onClick={() => setOpen(dated.find(overdue)?.id ?? null)}>
            {overdueCount} overdue
          </button>
        )}
        {conflictTaskIds.size > 0 && (
          <button className="it-tag it-tag--attention" onClick={() => setOpen(conflicts[0]?.to ?? null)}>
            {plural(conflictTaskIds.size, "date conflict")}
          </button>
        )}
        {undated.length > 0 && (
          <a className="it-tag" href="#undated">
            {undated.length} without dates
          </a>
        )}
        <span style={{ marginLeft: "auto" }} />
        <span className="it-seg it-tl__desktop" role="radiogroup" aria-label="Zoom">
          {(["weeks", "months"] as const).map((z) => (
            <button key={z} role="radio" aria-checked={zoom === z} className="it-seg__item" onClick={() => setZoom(z)}>
              {z === "weeks" ? "Weeks" : "Months"}
            </button>
          ))}
        </span>
        <button className="it-btn it-btn--sm it-tl__desktop" onClick={scrollToToday}>
          Today
        </button>
      </div>

      {dated.length === 0 ? (
        <div className="it-card it-tl__desktop" style={{ textAlign: "center", padding: "var(--it-space-10)" }}>
          <h2 className="it-title3">Nothing is dated yet</h2>
          <p className="it-secondary it-body-sm">Give tasks a start or due date and they appear here.</p>
        </div>
      ) : (
        <div className="it-tl__board it-tl__desktop">
          <div className="it-tl__labels">
            <div className="it-tl__head it-caption">Task</div>
            {rows.map((r, i) =>
              r.kind === "group" ? (
                <div key={`g${i}`} className="it-tl__group">
                  {r.label}
                </div>
              ) : (
                <button key={r.task.id} aria-label={`${r.task.title}${r.task.milestone ? ", milestone" : ""}${nameOf(r.task.ownerId) ? `, owner ${nameOf(r.task.ownerId)}` : ", no owner"}`} className={`it-tl__label${open === r.task.id ? " is-open" : ""}`} onClick={() => setOpen(open === r.task.id ? null : r.task.id)}>
                  <span className={`it-tl__title${r.task.milestone ? " is-milestone" : ""}`}>
                    {r.task.milestone && <span className="it-tl__mini-diamond" aria-hidden="true" />}
                    {r.task.title}
                  </span>
                  {r.task.ownerId && nameOf(r.task.ownerId) ? <Avatar id={r.task.ownerId} name={nameOf(r.task.ownerId)!} /> : <span className="it-tl__no-owner" title="No owner" />}
                </button>
              ),
            )}
          </div>

          <div className="it-tl__scroll" ref={scrollRef}>
            <div style={{ width, position: "relative" }}>
              <div className="it-tl__head it-tl__ticks">
                {ticks.map((t) => (
                  <span key={t.n} className="it-caption" style={{ left: x(t.n) + 8 }}>
                    {t.label}
                  </span>
                ))}
              </div>
              <div className="it-tl__canvas" style={{ height }} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => (drag.current = null)}>
                {ticks.map((t, i) => (i % 2 === 0 ? <span key={t.n} className="it-tl__band" style={{ left: x(t.n), width: ((ticks[i + 1]?.n ?? startN + days) - t.n) * dayW }} /> : null))}
                {todayN >= startN && todayN < startN + days && (
                  <span className="it-tl__today" style={{ left: x(todayN) + dayW / 2 }}>
                    <span>Today</span>
                  </span>
                )}

                <svg className="it-tl__links" width={width} height={height} aria-hidden="true">
                  {deps.map((d) => {
                    const p = byId.get(d.from);
                    const s = byId.get(d.to);
                    const y1 = rowY.get(d.from);
                    const y2 = rowY.get(d.to);
                    if (!p || !s || y1 === undefined || y2 === undefined) return null;
                    const x1 = x(span(p)!.e + 1) - (span(p)!.single ? dayW / 2 - 6 : 0);
                    const x2 = x(span(s)!.s) + (span(s)!.single ? dayW / 2 - 6 : 0);
                    const mid = y2 > y1 ? y2 - ROW / 2 : y2 + ROW / 2;
                    const bad = conflicts.some((c) => c.from === d.from && c.to === d.to);
                    return (
                      <path
                        key={`${d.from}-${d.to}`}
                        d={`M${x1} ${y1} h8 V${mid} H${x2 - 8} V${y2} H${x2}`}
                        className={bad ? "it-tl__link is-conflict" : "it-tl__link"}
                      />
                    );
                  })}
                </svg>

                {rows.map((r) => {
                  if (r.kind !== "task") return null;
                  const t = r.task;
                  const sp = span(t)!;
                  const cy = rowY.get(t.id)!;
                  const flag = flagFor(t);
                  const isOver = overdue(t);
                  const isConflict = conflictTaskIds.has(t.id);
                  const label = `${t.title}: ${t.start ? `${formatShortDate(t.start)} to ` : ""}${formatShortDate(t.due ?? t.start)}, ${STATUS_LABEL[t.status]}${isOver ? ", overdue" : ""}${isConflict ? ", date conflict" : ""}`;
                  const common = {
                    "aria-label": label,
                    title: label,
                    onClick: (e: React.MouseEvent) => {
                      if (e.detail === 0) setOpen(open === t.id ? null : t.id); // keyboard activation
                    },
                    onPointerDown: (e: React.PointerEvent) => onPointerDown(e, t, "move"),
                  };
                  let mark: React.ReactNode;
                  let endX: number;
                  if (t.milestone) {
                    const cx = x(sp.e) + dayW / 2;
                    endX = cx + 12;
                    mark = <button {...common} className={`it-tl__diamond${isOver ? " is-overdue" : ""}${isConflict ? " is-conflict" : ""}${open === t.id ? " is-open" : ""}`} style={{ left: cx - 8, top: cy - 8 }} />;
                  } else if (sp.single) {
                    const cx = x(sp.e) + dayW / 2;
                    endX = cx + 10;
                    mark = <button {...common} className={`it-tl__dot${isOver ? " is-overdue" : ""}${t.status === "completed" ? " is-done" : ""}${isConflict ? " is-conflict" : ""}${open === t.id ? " is-open" : ""}`} style={{ left: cx - 7, top: cy - 7 }} />;
                  } else {
                    const left = x(sp.s);
                    const w = (sp.e - sp.s + 1) * dayW;
                    endX = left + w + 8;
                    mark = (
                      <button
                        {...common}
                        className={`it-tl__barmark it-tl__s-${t.status}${isOver ? " is-overdue" : ""}${isConflict ? " is-conflict" : ""}${open === t.id ? " is-open" : ""}${canEdit ? " is-editable" : ""}`}
                        style={{ left, width: w, top: cy - 13 }}
                      >
                        {w > 70 && <span className="it-tl__bartext">{isOver ? `Due ${formatShortDate(t.due)}` : STATUS_LABEL[t.status]}</span>}
                        {canEdit && <span className="it-tl__handle" onPointerDown={(e) => onPointerDown(e, t, "end")} aria-hidden="true" />}
                      </button>
                    );
                  }
                  return (
                    <div key={t.id}>
                      {mark}
                      {flag && (
                        <span className={`it-tl__flag${flag.tone ? ` is-${flag.tone}` : ""}`} style={{ left: endX, top: cy - 9 }}>
                          {flag.text}
                        </span>
                      )}
                    </div>
                  );
                })}

                {openTask && rowY.has(openTask.id) && (
                  <DateCard
                    key={`${openTask.id}-${openTask.start}-${openTask.due}`}
                    task={openTask}
                    projectId={projectId}
                    owner={nameOf(openTask.ownerId)}
                    workstream={workstreams.find((w) => w.id === openTask.workstreamId)?.name ?? null}
                    conflicts={conflictFor(openTask.id).map((c) => (c.to === openTask.id ? `Starts before ${c.p!.title} is due (${formatShortDate(c.p!.due ?? c.p!.start)}), which it depends on.` : `${c.s!.title} starts before this is due, and it depends on this.`))}
                    overdue={overdue(openTask)}
                    canEdit={canEdit}
                    onSave={(s, d) => {
                      commit(openTask.id, s, d);
                      setOpen(null);
                    }}
                    onClose={() => setOpen(null)}
                    style={(() => {
                      const sp = span(openTask)!;
                      const left = Math.min(Math.max(8, x(sp.e + 1) + 16), width - 300);
                      const top = Math.min(rowY.get(openTask.id)! + 24, height - 250);
                      return { left, top: Math.max(4, top) };
                    })()}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="it-tl__legend it-caption it-tl__desktop">
        <span><i className="it-tl__key it-tl__s-completed" />Done</span>
        <span><i className="it-tl__key it-tl__s-in_motion" />Status colour on the left edge</span>
        <span><i className="it-tl__key is-overdue" />Overdue</span>
        <span><i className="it-tl__key is-conflict" />Date conflict</span>
        <span><i className="it-tl__key-dot" />Due date only</span>
        <span><i className="it-tl__mini-diamond" />Milestone</span>
        <span><i className="it-tl__key-line" />Depends on</span>
        {canEdit && <span>Drag a bar to move it; drag its right edge to change the due date.</span>}
      </div>

      <WeekList tasks={dated} today={today} projectId={projectId} overdue={overdue} conflictIds={conflictTaskIds} />

      {undated.length > 0 && (
        <section id="undated" className="it-card it-tl__tray">
          <h2 className="it-title3">Without dates</h2>
          <p className="it-body-sm it-secondary">These stay in the project&apos;s task list too. Give them a date to place them on the timeline.</p>
          {undated.map((t) => (
            <UndatedRow key={t.id} task={t} owner={nameOf(t.ownerId)} workstream={workstreams.find((w) => w.id === t.workstreamId)?.name ?? null} canEdit={canEdit} projectId={projectId} onSave={(s, d) => commit(t.id, s, d)} />
          ))}
        </section>
      )}

      {toast && (
        <div className="it-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

function DateCard(props: {
  task: TimelineTask;
  projectId: string;
  owner: string | null;
  workstream: string | null;
  conflicts: string[];
  overdue: boolean;
  canEdit: boolean;
  style: React.CSSProperties;
  onSave: (start: string | null, due: string | null) => void;
  onClose: () => void;
}) {
  const { task, projectId, owner, workstream, conflicts, overdue, canEdit, style, onSave, onClose } = props;
  const [start, setStart] = useState(task.start ?? "");
  const [due, setDue] = useState(task.due ?? "");
  const invalid = !!start && !!due && start > due;
  const changed = start !== (task.start ?? "") || due !== (task.due ?? "");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement;
      if (ref.current && !ref.current.contains(el) && !el.closest(".it-tl__barmark, .it-tl__dot, .it-tl__diamond, .it-tl__label, .it-tl__bar")) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    ref.current?.querySelector<HTMLElement>("input, a")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="it-tl__card" style={style} role="dialog" aria-label={`Dates for ${task.title}`} onPointerDown={(e) => e.stopPropagation()}>
      <h3 className="it-tl__card-title">{task.title}</h3>
      <p className="it-caption">{[workstream, STATUS_LABEL[task.status], owner ?? "No owner", task.milestone ? "Milestone" : null].filter(Boolean).join(" · ")}</p>
      {canEdit ? (
        <div className="it-tl__fields">
          <label className="it-field">
            <span className="it-field__label">Start</span>
            <input type="date" className="it-input" value={start} max={due || undefined} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="it-field">
            <span className="it-field__label">Due</span>
            <input type="date" className="it-input" value={due} min={start || undefined} onChange={(e) => setDue(e.target.value)} />
          </label>
        </div>
      ) : (
        <p className="it-body-sm" style={{ margin: "var(--it-space-3) 0" }}>
          {task.start ? `${formatShortDate(task.start)} to ${formatShortDate(task.due)}` : `Due ${formatShortDate(task.due)}`}
        </p>
      )}
      {invalid && <p className="it-tl__warn">The start date must be on or before the due date.</p>}
      {overdue && <p className="it-tl__warn is-danger">This was due {formatShortDate(task.due)} and isn&apos;t complete.</p>}
      {conflicts.map((c) => (
        <p key={c} className="it-tl__warn">
          {c}
        </p>
      ))}
      <div className="it-row-flex" style={{ justifyContent: "space-between", marginTop: "var(--it-space-3)" }}>
        <Link href={`/projects/${projectId}?task=${task.id}`} className="it-tl__open">
          Open task
        </Link>
        {canEdit && (
          <button className="it-btn it-btn--primary it-btn--sm" disabled={!changed || invalid} onClick={() => onSave(start || null, due || null)}>
            Save dates
          </button>
        )}
      </div>
    </div>
  );
}

function UndatedRow(props: { task: TimelineTask; owner: string | null; workstream: string | null; canEdit: boolean; projectId: string; onSave: (s: string | null, d: string | null) => void }) {
  const { task, owner, workstream, canEdit, projectId, onSave } = props;
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState("");
  const [due, setDue] = useState("");
  const invalid = !!start && !!due && start > due;
  return (
    <div className="it-tl__undated">
      <StatusRing status={task.status} />
      <Link href={`/projects/${projectId}?task=${task.id}`} className="it-tl__undated-title">
        {task.title}
      </Link>
      {workstream && <span className="it-caption">{workstream}</span>}
      {owner && task.ownerId ? <Avatar id={task.ownerId} name={owner} /> : <span className="it-tl__no-owner" title="No owner" />}
      {canEdit &&
        (editing ? (
          <span className="it-row-flex">
            <input type="date" className="it-input it-tl__mini-input" aria-label="Start date" value={start} max={due || undefined} onChange={(e) => setStart(e.target.value)} />
            <input type="date" className="it-input it-tl__mini-input" aria-label="Due date" value={due} min={start || undefined} onChange={(e) => setDue(e.target.value)} />
            <button className="it-btn it-btn--primary it-btn--sm" disabled={(!start && !due) || invalid} onClick={() => onSave(start || null, due || null)}>
              Save
            </button>
            <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => setEditing(true)}>
            Set dates
          </button>
        ))}
    </div>
  );
}

/** Small screens: the board becomes a dated list grouped by week (dragging isn't practical there). */
function WeekList({ tasks, today, projectId, overdue, conflictIds }: { tasks: TimelineTask[]; today: string; projectId: string; overdue: (t: TimelineTask) => boolean; conflictIds: Set<string> }) {
  const sorted = [...tasks].sort((a, b) => (a.due ?? a.start ?? "").localeCompare(b.due ?? b.start ?? ""));
  const weeks = new Map<number, TimelineTask[]>();
  for (const t of sorted) {
    const n = dayNum(t.due ?? t.start!);
    const monday = n - ((n + 3) % 7);
    weeks.set(monday, [...(weeks.get(monday) ?? []), t]);
  }
  const thisWeek = dayNum(today) - ((dayNum(today) + 3) % 7);
  return (
    <div className="it-tl__mobile">
      {[...weeks.entries()].map(([monday, list]) => (
        <section key={monday} className="it-tl__week">
          <h2 className="it-caption">{monday === thisWeek ? "This week" : `Week of ${formatShortDate(isoOf(monday))}`}</h2>
          {list.map((t) => (
            <Link key={t.id} href={`/projects/${projectId}?task=${t.id}`} className="it-tl__week-row">
              {t.milestone ? <span className="it-tl__mini-diamond" aria-hidden="true" /> : <StatusRing status={t.status} />}
              <span className="it-tl__undated-title">{t.title}</span>
              {overdue(t) ? <span className="it-tag it-tag--danger">Overdue</span> : conflictIds.has(t.id) ? <span className="it-tag it-tag--attention">Date conflict</span> : null}
              <span className="it-caption">{t.start && t.due ? `${formatShortDate(t.start)} – ${formatShortDate(t.due)}` : formatShortDate(t.due ?? t.start)}</span>
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
