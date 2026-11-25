"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/data";

export async function createProject(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  if (!name) redirect("/projects/new?error=" + encodeURIComponent("Enter a project name."));

  const { supabase, workspace } = await requireWorkspace();
  const { data: id, error } = await supabase.rpc("create_project", { p_workspace: workspace.id, p_name: name, p_summary: summary || null });
  if (error || !id) redirect("/projects/new?error=" + encodeURIComponent("Couldn't create the project. Try again."));
  revalidatePath("/", "layout");
  redirect(`/projects/${id}/create`);
}
