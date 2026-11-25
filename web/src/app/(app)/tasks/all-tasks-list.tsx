"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { StatusMenu } from "@/components/status-menu";
import { formatShortDate, type TaskStatus } from "@/components/status";
import { TaskOwner } from "../projects/[id]/task-owner";
import { setTaskStatus } from "../projects/[id]/actions";

type Task = { id: string; title: string; status: TaskStatus; owner_id: string | null; due_date: string | null; project_id: string; status_reason: string | null };

export function AllTasksList({
  tasks,
  projects,
  members,
  editableProjectIds,
  today,
}: {
  tasks: Task[];
  projects: { id: string; name: string; color: string }[];
  members: { id: string; name: string }[];
  editableProjectIds: string[];
  today: string;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [state, setOptimistic] = useOptimistic(tasks, (s, p: { id: string; status: TaskStatus }) => s.map((t) => (t.id === p.id ? { ...t, status: p.status } : t)));
  const open = (t: Task) => router.push(`/projects/${t.project_id}?task=${t.id}`);

  return (
    <div role="list">
      {state.map((t) => {
        const project = projects.find((p) => p.id === t.project_id);
        const canEdit = editableProjectIds.includes(t.project_id);
        const overdue = !!t.due_date && t.due_date < today && t.status !== "completed" && t.status !== "cancelled";
        return (
          <div
            key={t.id}
            role="listitem"
            tabIndex={0}
            className={`it-row${t.status === "completed" ? " it-row--done" : ""}${t.status === "cancelled" ? " it-row--cancelled" : ""}`}
            onClick={() => open(t)}
            onKeyDown={(e) => e.key === "Enter" && open(t)}
          >
            <StatusMenu
              status={t.status}
              disabled={!canEdit}
              onSelect={(s) => {
                // Waiting and Blocked need a reason, collected in the task panel.
                if (s === "waiting" || s === "blocked") return open(t);
                start(async () => {
                  setOptimistic({ id: t.id, status: s });
                  await setTaskStatus(t.project_id, t.id, s);
                  router.refresh();
                });
              }}
            />
            <span className="it-row__title">{t.title}</span>
            {t.status_reason && (t.status === "blocked" || t.status === "waiting") && (
              <span className="it-tag it-tag--attention" style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis" }} title={t.status_reason}>
                {t.status_reason}
              </span>
            )}
            {project && (
              <span className="it-tag" title={project.name} style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }}>
                <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${project.color})` }} aria-hidden="true" />
                {project.name}
              </span>
            )}
            <TaskOwner projectId={t.project_id} taskId={t.id} ownerId={t.owner_id} members={members} canEdit={canEdit} />
            <span className={`it-row__date${overdue ? " it-row__date--overdue" : ""}`}>
              {overdue && <span aria-hidden="true">● </span>}
              {formatShortDate(t.due_date)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
