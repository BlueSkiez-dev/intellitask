import Link from "next/link";
import { cookies } from "next/headers";
import { requireWorkspace, getProjects, getWorkspaceMembers } from "@/lib/data";
import type { TaskStatus } from "@/components/status";
import { TimelineBoard, type TimelineTask } from "./timeline-board";
import { ProjectPicker } from "./project-picker";

// Timeline (PRD TIM-01): one project at a time. Opens on ?project=, else the project last viewed, else the first.
export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project: requested } = await searchParams;
  const { supabase, workspace } = await requireWorkspace();
  const [projects, members, jar] = await Promise.all([getProjects(workspace.id), getWorkspaceMembers(workspace.id), cookies()]);

  if (projects.length === 0) {
    return (
      <main className="it-page">
        <h1 className="it-title1">Timeline</h1>
        <div className="it-empty">
          <h2 className="it-title3">No projects yet</h2>
          <p className="it-secondary it-body-sm">Create a project and publish a plan to see its work over time.</p>
        </div>
      </main>
    );
  }

  const last = jar.get("it_last_project")?.value;
  const project = projects.find((p) => p.id === requested) ?? projects.find((p) => p.id === last) ?? projects[0];

  const [{ data: workstreams }, { data: tasks }, { data: canEdit }] = await Promise.all([
    supabase.from("workstreams").select("id, name, sort_order").eq("project_id", project.id).order("sort_order"),
    supabase
      .from("tasks")
      .select("id, title, status, owner_id, start_date, due_date, is_milestone, workstream_id, sort_order")
      .eq("project_id", project.id)
      .order("sort_order"),
    supabase.rpc("can_edit_project", { p: project.id }),
  ]);
  const ids = (tasks ?? []).map((t) => t.id);
  const { data: deps } = ids.length
    ? await supabase.from("task_dependencies").select("predecessor_id, successor_id").in("successor_id", ids)
    : { data: [] as { predecessor_id: string; successor_id: string }[] };

  const timelineTasks: TimelineTask[] = (tasks ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status as TaskStatus,
    ownerId: t.owner_id,
    start: t.start_date,
    due: t.due_date,
    milestone: t.is_milestone,
    workstreamId: t.workstream_id,
  }));

  return (
    <main className="it-page it-page--wide">
      <div className="it-page-head">
        <div>
          <h1 className="it-title1">Timeline</h1>
        </div>
        <span style={{ marginLeft: "auto" }} />
        <ProjectPicker projects={projects.map((p) => ({ id: p.id, name: p.name }))} current={project.id} />
        <Link href={`/projects/${project.id}`} className="it-btn">
          Open project
        </Link>
      </div>
      <TimelineBoard
        key={project.id}
        projectId={project.id}
        projectName={project.name}
        workstreams={(workstreams ?? []).map((w) => ({ id: w.id, name: w.name }))}
        tasks={timelineTasks}
        deps={(deps ?? []).filter((d) => ids.includes(d.predecessor_id)).map((d) => ({ from: d.predecessor_id, to: d.successor_id }))}
        members={members.map((m) => ({ id: m.id, name: m.name }))}
        canEdit={!!canEdit}
        today={new Date().toISOString().slice(0, 10)}
      />
    </main>
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
