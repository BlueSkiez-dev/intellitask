import Link from "next/link";
import { requireWorkspace, getProjects } from "@/lib/data";

export default async function ProjectsPage() {
  const { workspace } = await requireWorkspace();
  const projects = await getProjects(workspace.id);
  return (
    <main className="it-page">
      <div className="it-page-head">
        <h1 className="it-title1">Projects</h1>
        <Link href="/projects/new" className="it-btn it-btn--primary" style={{ marginLeft: "auto" }}>
          New project
        </Link>
      </div>
      <div style={{ marginTop: "var(--it-space-6)" }}>
        {projects.map((p) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="it-row" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${p.color})` }} aria-hidden="true" />
            <span className="it-row__title">{p.name}</span>
            <span className="it-tag">{p.status === "draft" ? "Draft" : p.status.charAt(0).toUpperCase() + p.status.slice(1)}</span>
          </Link>
        ))}
        {projects.length === 0 && <p className="it-secondary">No projects yet.</p>}
      </div>
    </main>
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
