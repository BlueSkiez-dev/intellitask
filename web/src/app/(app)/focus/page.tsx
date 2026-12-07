import Link from "next/link";
import { requireWorkspace, getProjects } from "@/lib/data";
import type { TaskStatus } from "@/components/status";
import { FocusList, type FocusTask } from "./focus-list";
import { focusWindow } from "@/lib/dates";

export const metadata = { title: "My Focus · Intellitask" };
export const instant = false;

export default async function FocusPage() {
  const { supabase, user, profile, workspace } = await requireWorkspace();
  // Scoped to the current workspace (people in several workspaces switch between them).
  const projectIds = (await getProjects(workspace.id)).map((p) => p.id);
  const { data } = await supabase
    .from("tasks")
    .select("id, title, status, due_date, status_reason, project_id, completed_at, projects(name, color)")
    .eq("owner_id", user.id)
    .in("project_id", projectIds.length ? projectIds : ["00000000-0000-0000-0000-000000000000"])
    .order("due_date", { ascending: true, nullsFirst: false });

  // Tasks where I'm only a collaborator are listed separately from the ones I own (PRD FOC-01, TSK-02).
  const { data: collabRows } = await supabase
    .from("task_collaborators")
    .select("tasks(id, title, status, due_date, status_reason, project_id, completed_at, projects(name, color))")
    .eq("user_id", user.id)
    .in("project_id", projectIds.length ? projectIds : ["00000000-0000-0000-0000-000000000000"]);

  // Tasks someone marked as completed that are waiting on my approval (migration 0014).
  const { data: approvalRows } = await supabase
    .from("task_approvals")
    .select("tasks(id, title, status, due_date, status_reason, project_id, completed_at, projects(name, color))")
    .eq("user_id", user.id)
    .is("approved_at", null)
    .in("project_id", projectIds.length ? projectIds : ["00000000-0000-0000-0000-000000000000"]);

  const { today, weekOut, weekAgo } = focusWindow();

  const tasks: FocusTask[] = (data ?? []).map((t) => {
    const p = t.projects as unknown as { name: string; color: string } | null;
    return { id: t.id, title: t.title, status: t.status as TaskStatus, due_date: t.due_date, status_reason: t.status_reason, project_id: t.project_id, project_name: p?.name ?? "", project_color: p?.color ?? "clay", completed_at: t.completed_at };
  });

  const collaborating: FocusTask[] = (collabRows ?? [])
    .map((c) => c.tasks as unknown as { id: string; title: string; status: string; due_date: string | null; status_reason: string | null; project_id: string; completed_at: string | null; projects: { name: string; color: string } | null } | null)
    .filter((t): t is NonNullable<typeof t> => !!t && t.status !== "completed" && t.status !== "cancelled")
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
    .map((t) => ({ id: t.id, title: t.title, status: t.status as TaskStatus, due_date: t.due_date, status_reason: t.status_reason, project_id: t.project_id, project_name: t.projects?.name ?? "", project_color: t.projects?.color ?? "clay", completed_at: t.completed_at }));

  const toApprove: FocusTask[] = (approvalRows ?? [])
    .map((c) => c.tasks as unknown as { id: string; title: string; status: string; due_date: string | null; status_reason: string | null; project_id: string; completed_at: string | null; projects: { name: string; color: string } | null } | null)
    .filter((t): t is NonNullable<typeof t> => !!t && t.status === "pending_approval")
    .map((t) => ({ id: t.id, title: t.title, status: t.status as TaskStatus, due_date: t.due_date, status_reason: t.status_reason, project_id: t.project_id, project_name: t.projects?.name ?? "", project_color: t.projects?.color ?? "clay", completed_at: t.completed_at }));
  const approvalIds = new Set(toApprove.map((t) => t.id));

  const open = tasks.filter((t) => t.status !== "completed" && t.status !== "cancelled" && !approvalIds.has(t.id));
  // Each task appears once, in the most urgent group it qualifies for (PRD FOC-01).
  const overdue = open.filter((t) => t.due_date && t.due_date < today);
  const stuck = open.filter((t) => !overdue.includes(t) && (t.status === "blocked" || t.status === "waiting"));
  const dueSoon = open.filter((t) => !overdue.includes(t) && !stuck.includes(t) && t.due_date && t.due_date <= weekOut);
  const inMotion = open.filter((t) => ![...overdue, ...stuck, ...dueSoon].includes(t) && (t.status === "in_motion" || t.status === "in_review" || t.status === "pending_approval"));
  const later = open.filter((t) => ![...overdue, ...stuck, ...dueSoon, ...inMotion].includes(t));
  const doneRecently = tasks.filter((t) => t.status === "completed" && t.completed_at && t.completed_at >= weekAgo);

  const first = profile?.display_name?.split(" ")[0];
  const groups = [
    { key: "approve", title: "Awaiting your approval", tasks: toApprove },
    { key: "overdue", title: "Overdue", tasks: overdue },
    { key: "soon", title: "Due this week", tasks: dueSoon },
    { key: "stuck", title: "Waiting and blocked", tasks: stuck },
    { key: "motion", title: "In motion", tasks: inMotion },
    { key: "later", title: "Later", tasks: later },
    { key: "collab", title: "Collaborating on", tasks: collaborating.filter((t) => !approvalIds.has(t.id)) },
    // Recently completed stays visible so finishing a task is seen, not vanished.
    { key: "done", title: "Completed this week", tasks: doneRecently },
  ].filter((g) => g.tasks.length > 0);

  const summary = [
    toApprove.length && `${toApprove.length} awaiting your approval`,
    overdue.length && `${overdue.length} overdue`,
    dueSoon.length && `${dueSoon.length} due this week`,
    stuck.length && `${stuck.length} waiting or blocked`,
    doneRecently.length && `${doneRecently.length} completed in the last 7 days`,
  ].filter(Boolean);

  return (
    <main className="it-page">
      <h1 className="it-title1">My Focus</h1>
      <p className="it-reading" style={{ marginTop: "var(--it-space-3)" }}>
        {open.length + toApprove.length === 0
          ? `Nothing on your plate${first ? `, ${first}` : ""}.${doneRecently.length ? ` You completed ${doneRecently.length} ${doneRecently.length === 1 ? "task" : "tasks"} this week.` : ""} New assignments will show up here.`
          : `${first ? `${first}, you` : "You"} have ${open.length + toApprove.length} open ${open.length + toApprove.length === 1 ? "task" : "tasks"}${summary.length ? `: ${summary.join(", ")}.` : "."}`}
      </p>

      {groups.length === 0 ? (
        <div className="it-empty">
          <p className="it-secondary it-body-sm">Tasks assigned to you across every project appear here, sorted by what needs you first.</p>
          <Link href="/projects" className="it-btn">
            Browse projects
          </Link>
        </div>
      ) : (
        <div style={{ marginTop: "var(--it-space-7)" }}>
          <FocusList groups={groups} today={today} />
        </div>
      )}
    </main>
  );
}
