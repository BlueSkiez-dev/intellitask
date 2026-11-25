"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createWorkspace(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/onboarding?error=" + encodeURIComponent("Enter a workspace name."));
  if (name.length > 80) redirect("/onboarding?error=" + encodeURIComponent("Keep the name under 80 characters."));

  const supabase = await createClient();
  // Guard against duplicate workspaces from repeated submits (PRD WS-01).
  const { data: existing } = await supabase.from("workspace_members").select("workspace_id").limit(1);
  if (!existing?.length) {
    const { error } = await supabase.rpc("create_workspace", { p_name: name });
    if (error) redirect("/onboarding?error=" + encodeURIComponent("Couldn't create the workspace. Try again."));
  }
  redirect("/projects/new");
}
