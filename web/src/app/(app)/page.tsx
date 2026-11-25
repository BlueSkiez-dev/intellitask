import { redirect } from "next/navigation";
import { requireWorkspace, getProjects } from "@/lib/data";

export default async function Home() {
  const { workspace } = await requireWorkspace();
  const projects = await getProjects(workspace.id);
  redirect(projects.length ? `/projects/${projects[0].id}` : "/projects/new");
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
