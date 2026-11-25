import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireWorkspace, getWorkspaceMembers } from "@/lib/data";
import type { ReviewPlan } from "@/lib/plan";
import { ReviewWorkspace } from "./review-workspace";

export const metadata = { title: "Review plan · Intellitask" };

export default async function ReviewPage({ params }: { params: Promise<{ id: string; proposalId: string }> }) {
  const { id, proposalId } = await params;
  const { supabase, workspace } = await requireWorkspace();

  const [{ data: project }, { data: proposal }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("id", id).single(),
    supabase.from("ai_proposals").select("id, kind, status, plan, source_ids, error_reason, project_id").eq("id", proposalId).single(),
  ]);
  if (!project || !proposal || proposal.project_id !== id) notFound();
  if (proposal.kind === "changes") redirect(`/projects/${id}/changes/${proposalId}`);
  if (proposal.status === "published") redirect(`/projects/${id}`);

  if (proposal.status !== "draft" || !proposal.plan) {
    return (
      <main className="it-page">
        <h1 className="it-title1">{project.name}</h1>
        <div className="it-empty">
          <h2 className="it-title3">{proposal.status === "generating" ? "This plan is still being generated" : "This plan isn't available"}</h2>
          <p className="it-secondary it-body-sm" style={{ maxWidth: 420, margin: "var(--it-space-2) auto var(--it-space-5)" }}>
            {proposal.status === "failed" ? proposal.error_reason || "Plan generation failed." : proposal.status === "discarded" ? "This draft was discarded." : "Refresh in a moment."}
          </p>
          <Link className="it-btn" href={`/projects/${id}/create`}>
            Add sources again
          </Link>
        </div>
      </main>
    );
  }

  const [{ data: sources }, members, { data: canPublish }] = await Promise.all([
    supabase.from("sources").select("id, name, kind").in("id", proposal.source_ids),
    getWorkspaceMembers(workspace.id),
    supabase.rpc("is_project_lead", { p: id }),
  ]);

  return (
    <ReviewWorkspace
      projectId={id}
      projectName={project.name}
      proposalId={proposal.id}
      initialPlan={proposal.plan as ReviewPlan}
      sources={(sources ?? []).map((s) => ({ id: s.id, name: s.name, kind: s.kind }))}
      members={members.map((m) => ({ id: m.id, name: m.name }))}
      canPublish={!!canPublish}
    />
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
