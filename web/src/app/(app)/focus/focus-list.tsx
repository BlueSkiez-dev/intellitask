"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { StatusMenu } from "@/components/status-menu";
import { formatShortDate, type TaskStatus } from "@/components/status";
import { setTaskStatus } from "../projects/[id]/actions";

export type FocusTask = {
  id: string;
  title: string;
  status: TaskStatus;
  due_date: string | null;
  status_reason: string | null;
  project_id: string;
  project_name: string;
  project_color: string;
  completed_at: string | null;
};

export function FocusList({ groups, today }: { groups: { key: string; title: string; tasks: FocusTask[] }[]; today: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  const all = groups.flatMap((g) => g.tasks);
  const [state, setOptimistic] = useOptimistic(all, (s, p: { id: string; status: TaskStatus }) => s.map((t) => (t.id === p.id ? { ...t, status: p.status } : t)));
  const statusOf = (id: string) => state.find((t) => t.id === id)?.status ?? "ready";

  function change(t: FocusTask, s: TaskStatus) {
    // Waiting and Blocked need a reason, which the task panel collects.
    if (s === "waiting" || s === "blocked") return router.push(`/projects/${t.project_id}?task=${t.id}`);
    start(async () => {
      setOptimistic({ id: t.id, status: s });
      await setTaskStatus(t.project_id, t.id, s);
      router.refresh();
    });
  }

  return (
    <>
      {groups.map((g) => (
        <section key={g.key} className="it-ws-section" aria-labelledby={`g-${g.key}`}>
          <h2 id={`g-${g.key}`} className="it-title2">
            {g.title}
          </h2>
          <p className="it-ws-meta">
            {g.tasks.length} {g.tasks.length === 1 ? "task" : "tasks"}
          </p>
          {g.tasks.map((t) => {
            const status = statusOf(t.id);
            const overdue = !!t.due_date && t.due_date < today && status !== "completed";
            return (
              <div
                key={t.id}
                className={`it-row${status === "completed" ? " it-row--done" : ""}`}
                role="link"
                tabIndex={0}
                onClick={() => router.push(`/projects/${t.project_id}?task=${t.id}`)}
                onKeyDown={(e) => e.key === "Enter" && router.push(`/projects/${t.project_id}?task=${t.id}`)}
              >
                <StatusMenu status={status} onSelect={(s) => change(t, s)} />
                <span className="it-row__title">{t.title}</span>
                {t.status_reason && (status === "blocked" || status === "waiting") && (
                  <span className="it-tag it-tag--attention" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }} title={t.status_reason}>
                    {t.status_reason}
                  </span>
                )}
                <span className="it-tag" title={t.project_name} style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis" }}>
                  <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${t.project_color})` }} aria-hidden="true" />
                  {t.project_name}
                </span>
                <span className={`it-row__date${overdue ? " it-row__date--overdue" : ""}`}>
                  {overdue && <span aria-hidden="true">● </span>}
                  {formatShortDate(t.due_date)}
                </span>
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
