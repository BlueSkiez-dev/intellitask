import Link from "next/link";
import { requireWorkspace, getProjects, getWorkspaceMembers } from "@/lib/data";
import { focusWindow } from "@/lib/dates";
import type { TaskStatus } from "@/components/status";
import { TaskFilters, type Filters } from "./task-filters";
import { AllTasksList } from "./all-tasks-list";

export const metadata = { title: "All tasks · Intellitask" };
export const instant = false;

const STATUSES = ["ready", "in_motion", "waiting", "blocked", "in_review", "pending_approval", "completed", "cancelled"];

export default async function AllTasksPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const f = await searchParams;
  const { supabase, workspace, user } = await requireWorkspace();
  const [projects, members, { data: myRoles }] = await Promise.all([
    getProjects(workspace.id),
    getWorkspaceMembers(workspace.id),
    supabase.from("project_members").select("project_id, role").eq("user_id", user.id),
  ]);
  const { today, weekOut } = focusWindow();

  // All filters run in the database query, and RLS limits results to projects the user can access (PRD SRCH-01).
  let q = supabase
    .from("tasks")
    .select("id, title, status, owner_id, due_date, project_id, status_reason")
    .in("project_id", projects.length ? projects.map((p) => p.id) : ["00000000-0000-0000-0000-000000000000"]);
  if (f.q?.trim()) q = q.ilike("title", `%${f.q.trim().replace(/[%_]/g, "")}%`);
  if (f.project && projects.some((p) => p.id === f.project)) q = q.eq("project_id", f.project);
  if (f.status === "open") q = q.not("status", "in", "(completed,cancelled)");
  else if (f.status && STATUSES.includes(f.status)) q = q.eq("status", f.status);
  if (f.owner === "me") q = q.eq("owner_id", user.id);
  else if (f.owner === "none") q = q.is("owner_id", null);
  else if (f.owner && members.some((m) => m.id === f.owner)) q = q.eq("owner_id", f.owner);
  if (f.due === "overdue") q = q.lt("due_date", today).not("status", "in", "(completed,cancelled)");
  else if (f.due === "week") q = q.gte("due_date", today).lte("due_date", weekOut);
  else if (f.due === "none") q = q.is("due_date", null);
  q = f.sort === "title" ? q.order("title") : q.order("due_date", { ascending: true, nullsFirst: false }).order("title");

  const { data: tasks } = await q.limit(300);
  const editable = new Set((myRoles ?? []).filter((r) => r.role !== "viewer").map((r) => r.project_id));
  const active = Object.entries(f).some(([k, v]) => k !== "sort" && v);

  return (
    <main className="it-page">
      <h1 className="it-title1">All tasks</h1>
      <p className="it-body-sm it-muted" style={{ margin: "var(--it-space-2) 0 var(--it-space-5)" }}>
        {tasks?.length ?? 0} {tasks?.length === 1 ? "task" : "tasks"}
        {active ? (tasks?.length === 1 ? " matches your filters" : " match your filters") : " across your projects"}
      </p>
      <TaskFilters filters={f} projects={projects.map((p) => ({ id: p.id, name: p.name }))} members={members.map((m) => ({ id: m.id, name: m.name }))} />
      {(tasks?.length ?? 0) === 0 ? (
        <div className="it-empty" style={{ padding: "var(--it-space-12) var(--it-space-4)" }}>
          <h2 className="it-title3">No tasks match</h2>
          <p className="it-secondary it-body-sm">Try a different search or clear the filters.</p>
          <Link href="/tasks" className="it-btn it-btn--ghost">
            Clear filters
          </Link>
        </div>
      ) : (
        <div style={{ marginTop: "var(--it-space-4)" }}>
          <AllTasksList
            tasks={(tasks ?? []).map((t) => ({ ...t, status: t.status as TaskStatus }))}
            projects={projects.map((p) => ({ id: p.id, name: p.name, color: p.color }))}
            members={members.map((m) => ({ id: m.id, name: m.name }))}
            editableProjectIds={[...editable]}
            today={today}
          />
        </div>
      )}
    </main>
  );
}
