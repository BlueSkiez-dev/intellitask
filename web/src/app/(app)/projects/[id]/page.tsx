import Link from "next/link";
import { notFound } from "next/navigation";
import { requireWorkspace, getWorkspaceMembers } from "@/lib/data";
import type { TaskStatus } from "@/components/status";
import { ProjectTasks } from "./project-tasks";
import { MembersDialog } from "./members-dialog";
import { AskPanel } from "./ask-panel";
import { RememberProject } from "@/components/remember-project";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ published?: string; task?: string; applied?: string }> }) {
  const { id } = await params;
  const { published, task: focusTask, applied } = await searchParams;
  const { supabase, workspace, user } = await requireWorkspace();

  const { data: project } = await supabase.from("projects").select("id, name, summary, status").eq("id", id).single();
  if (!project) notFound();

  const [{ data: workstreams }, { data: tasks }, { data: drafts }, members] = await Promise.all([
    supabase.from("workstreams").select("id, name, sort_order").eq("project_id", id).order("sort_order"),
    supabase.from("tasks").select("id, title, status, owner_id, due_date, start_date, is_milestone, workstream_id, sort_order, origin, status_reason").eq("project_id", id).order("sort_order"),
    supabase.from("ai_proposals").select("id, kind, status, created_at").eq("project_id", id).in("status", ["draft", "generating"]).order("created_at", { ascending: false }),
    getWorkspaceMembers(workspace.id),
  ]);
  const { data: collabRows } = await supabase.from("task_collaborators").select("task_id, user_id").eq("project_id", id);
  const collaboratorsOf = (taskId: string) => (collabRows ?? []).filter((c) => c.task_id === taskId).map((c) => c.user_id);
  const [{ data: canEdit }, { data: pm }, { data: isLead }] = await Promise.all([
    supabase.rpc("can_edit_project", { p: id }),
    supabase.from("project_members").select("user_id, role").eq("project_id", id).order("created_at"),
    supabase.rpc("is_project_lead", { p: id }),
  ]);
  const memberList = members.map((m) => ({ id: m.id, name: m.name }));

  const today = new Date().toISOString().slice(0, 10);
  const draft = drafts?.find((d) => d.status === "draft");
  const hasTasks = (tasks?.length ?? 0) > 0;

  if (!hasTasks && !draft) {
    return (
      <main className="it-atmo it-atmo--warm it-focus-stage" style={{ flex: 1 }}>
        <div className="it-focus-card" style={{ width: 460, textAlign: "center", padding: "var(--it-space-8)" }}>
          <h1 className="it-title3">Start {project.name}</h1>
          <p className="it-secondary it-body-sm" style={{ margin: "var(--it-space-2) 0 var(--it-space-5)" }}>
            Add a brief, meeting notes or a document. Intellitask turns it into a plan you review before anyone sees it.
          </p>
          <Link href={`/projects/${id}/create`} className="it-btn it-btn--ai">
            <span className="it-ai-dot it-ai-dot--inverse" aria-hidden="true" />
            Create with Intelligence
          </Link>
        </div>
      </main>
    );
  }

  const total = tasks?.length ?? 0;
  const done = tasks?.filter((t) => t.status === "completed").length ?? 0;

  return (
    <main className="it-page">
      <RememberProject id={id} />
      <div className="it-page-head">
        <h1 className="it-title1">{project.name}</h1>
        <span style={{ marginLeft: "auto" }}>
          <MembersDialog
            projectId={id}
            members={memberList}
            projectMembers={(pm ?? []).map((m) => ({ id: m.user_id, role: m.role as "lead" | "member" | "viewer" }))}
            isLead={!!isLead}
            me={user.id}
          />
        </span>
        <Link href={`/timeline?project=${id}`} className="it-btn">
          Timeline
        </Link>
        <AskPanel projectId={id} projectName={project.name} />
        <Link href={`/projects/${id}/create`} className="it-btn">
          <span className="it-ai-dot" aria-hidden="true" />
          Add a source
        </Link>
      </div>
      {project.summary && (
        <p className="it-reading" style={{ marginTop: "var(--it-space-3)" }}>
          {project.summary}
        </p>
      )}
      <p className="it-body-sm it-muted" style={{ margin: "var(--it-space-3) 0 var(--it-space-6)" }}>
        {total} tasks · {done} completed · {workstreams?.length ?? 0} workstreams
      </p>

      {draft && (
        <div className="it-band" style={{ background: "var(--it-semantic-ai-tint)", marginBottom: "var(--it-space-6)" }}>
          <div className="it-band__item">
            <span className="it-ai-dot" aria-hidden="true" />
            <span className="it-band__text" style={{ color: "var(--it-semantic-ai-text)" }}>
              <b>{draft.kind === "changes" ? "Proposed changes are waiting for review." : "A draft plan is waiting for review."}</b> Nothing changes until you {draft.kind === "changes" ? "apply them" : "publish it"}.
            </span>
            <Link href={draft.kind === "changes" ? `/projects/${id}/changes/${draft.id}` : `/projects/${id}/review/${draft.id}`} className="it-btn it-btn--sm it-btn--on-surface">
              Review plan
            </Link>
          </div>
        </div>
      )}

      <ProjectTasks
        projectId={id}
        workstreams={(workstreams ?? []).map((w) => ({ id: w.id, name: w.name }))}
        tasks={(tasks ?? []).map((t) => ({ id: t.id, title: t.title, status: t.status as TaskStatus, owner_id: t.owner_id, due_date: t.due_date, start_date: t.start_date, is_milestone: t.is_milestone, collaborator_ids: collaboratorsOf(t.id), workstream_id: t.workstream_id, status_reason: t.status_reason }))}
        members={memberList}
        projectMemberIds={(pm ?? []).map((m) => m.user_id)}
        canEdit={!!canEdit}
        today={today}
        initialTaskId={focusTask ?? null}
        me={user.id}
      />
      {applied && (
        <div className="it-toast" role="status">
          {applied} {applied === "1" ? "change" : "changes"} applied to the plan
        </div>
      )}
      {published && (
        <div className="it-toast" role="status">
          Plan published · {published} tasks are live
        </div>
      )}
    </main>
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
