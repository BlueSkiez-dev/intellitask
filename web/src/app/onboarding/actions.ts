"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { WORKSPACE_COOKIE } from "@/lib/data";

export async function createWorkspace(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/onboarding?error=" + encodeURIComponent("Enter a workspace name."));
  if (name.length > 80) redirect("/onboarding?error=" + encodeURIComponent("Keep the name under 80 characters."));

  const another = formData.get("another") === "1";
  const back = another ? "/onboarding?new=1&error=" : "/onboarding?error=";
  const supabase = await createClient();
  // Guard against duplicate workspaces from repeated first-run submits (PRD WS-01). An extra workspace is asked for explicitly.
  const { data: existing } = await supabase.from("workspace_members").select("workspace_id").limit(1);
  if (!existing?.length || another) {
    const { data: id, error } = await supabase.rpc("create_workspace", { p_name: name });
    if (error || !id) redirect(back + encodeURIComponent("Couldn't create the workspace. Try again."));
    (await cookies()).set(WORKSPACE_COOKIE, id as string, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  }
  redirect("/projects/new");
}
