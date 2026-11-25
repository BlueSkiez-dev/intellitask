import Link from "next/link";
import { requireWorkspace, getProjects, getWorkspaceMembers } from "@/lib/data";
import { SourceRow } from "./source-row";

export const metadata = { title: "Sources · Intellitask" };
export const instant = false;

export default async function SourcesPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project: projectFilter } = await searchParams;
  const { supabase, workspace } = await requireWorkspace();
  const [projects, members] = await Promise.all([getProjects(workspace.id), getWorkspaceMembers(workspace.id)]);
  const ids = projects.filter((p) => !projectFilter || p.id === projectFilter).map((p) => p.id);
  const none = ["00000000-0000-0000-0000-000000000000"];

  // RLS returns only sources from projects the user belongs to (PRD SRC-03).
  const [{ data: sources }, { data: linked }] = await Promise.all([
    supabase
      .from("sources")
      .select("id, name, kind, mime_type, size_bytes, status, error_reason, submitted_by, created_at, project_id, storage_path")
      .in("project_id", ids.length ? ids : none)
      .order("created_at", { ascending: false }),
    supabase.from("tasks").select("source_id").in("project_id", ids.length ? ids : none).not("source_id", "is", null),
  ]);

  const taskCount = new Map<string, number>();
  for (const t of linked ?? []) taskCount.set(t.source_id!, (taskCount.get(t.source_id!) ?? 0) + 1);
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "Former member";

  return (
    <main className="it-page">
      <h1 className="it-title1">Sources</h1>
      <p className="it-body-sm it-muted" style={{ margin: "var(--it-space-2) 0 var(--it-space-5)" }}>
        The briefs, notes and documents your plans came from. Originals are never changed by the AI.
      </p>
      <div className="it-row-flex" style={{ flexWrap: "wrap", marginBottom: "var(--it-space-5)" }}>
        <Link href="/sources" className={`it-tag${!projectFilter ? " it-tag--inverse" : ""}`}>
          All projects
        </Link>
        {projects.map((p) => (
          <Link key={p.id} href={`/sources?project=${p.id}`} className={`it-tag${projectFilter === p.id ? " it-tag--inverse" : ""}`}>
            <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${p.color})` }} aria-hidden="true" />
            {p.name}
          </Link>
        ))}
      </div>

      {(sources?.length ?? 0) === 0 ? (
        <div className="it-empty">
          <h2 className="it-title3">No sources yet</h2>
          <p className="it-secondary it-body-sm">Add a brief or meeting notes to a project with Create with Intelligence.</p>
        </div>
      ) : (
        <div>
          {sources!.map((s) => (
            <SourceRow
              key={s.id}
              source={{
                id: s.id,
                name: s.name,
                kind: s.kind,
                sizeBytes: s.size_bytes,
                status: s.status,
                errorReason: s.error_reason,
                submittedBy: nameOf(s.submitted_by),
                createdAt: s.created_at,
                projectId: s.project_id,
                projectName: projects.find((p) => p.id === s.project_id)?.name ?? "",
                hasFile: !!s.storage_path,
                taskCount: taskCount.get(s.id) ?? 0,
              }}
            />
          ))}
        </div>
      )}
    </main>
  );
}
