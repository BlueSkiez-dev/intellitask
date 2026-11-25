import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireWorkspace, getWorkspaceMembers } from "@/lib/data";
import type { ReviewChangeSet } from "@/lib/plan";
import { ChangeReview } from "./change-review";

export const metadata = { title: "Review changes · Intellitask" };
export const instant = false;

export default async function ChangesPage({ params }: { params: Promise<{ id: string; proposalId: string }> }) {
  const { id, proposalId } = await params;
  const { supabase, workspace } = await requireWorkspace();
  const [{ data: project }, { data: proposal }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("id", id).single(),
    supabase.from("ai_proposals").select("id, kind, status, plan, source_ids, project_id").eq("id", proposalId).single(),
  ]);
  if (!project || !proposal || proposal.project_id !== id) notFound();
  if (proposal.kind !== "changes") redirect(`/projects/${id}/review/${proposalId}`);
  if (proposal.status === "published") redirect(`/projects/${id}`);
  if (proposal.status !== "draft" || !proposal.plan) {
    return (
      <main className="it-page">
        <h1 className="it-title1">{project.name}</h1>
        <div className="it-empty">
          <h2 className="it-title3">These changes aren&apos;t available</h2>
          <Link className="it-btn" href={`/projects/${id}`}>
            Back to the project
          </Link>
        </div>
      </main>
    );
  }

  const changes = proposal.plan as ReviewChangeSet;
  const taskIds = [...new Set(changes.items.map((i) => i.task_id).filter(Boolean))] as string[];
  // "Before" values come from the database, never from the model.
  const [{ data: tasks }, { data: sources }, members, { data: canEdit }] = await Promise.all([
    supabase.from("tasks").select("id, title, description, due_date, owner_id, status").in("id", taskIds.length ? taskIds : ["00000000-0000-0000-0000-000000000000"]),
    supabase.from("sources").select("id, name").in("id", proposal.source_ids),
    getWorkspaceMembers(workspace.id),
    supabase.rpc("can_edit_project", { p: id }),
  ]);

  return (
    <ChangeReview
      projectId={id}
      projectName={project.name}
      proposalId={proposal.id}
      initial={changes}
      existing={tasks ?? []}
      sources={sources ?? []}
      members={members.map((m) => ({ id: m.id, name: m.name }))}
      canApply={!!canEdit}
    />
  );
}
