import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type Member = { id: string; name: string; role: string };

/** Cookie holding the workspace the person last chose. Only an id; membership is checked on every read. */
export const WORKSPACE_COOKIE = "it_workspace";

/** Signed-in user, their profile and their current workspace (the one they chose, else their first). */
export const getSession = cache(async () => {
  // Everything behind sign-in is per-user, so render at request time.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from("profiles").select("id, display_name").eq("id", user.id).single(),
    supabase.from("workspace_members").select("workspace_id, role, workspaces(id, name)").eq("user_id", user.id).order("created_at"),
  ]);

  const all = (memberships ?? []).map((m) => ({ ...(m.workspaces as unknown as { id: string; name: string }), role: m.role as string }));
  const chosen = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const current = all.find((w) => w.id === chosen) ?? all[0];
  const workspace = current ? { id: current.id, name: current.name } : null;
  return { supabase, user, profile, workspace, role: current?.role ?? null, workspaces: all };
});

export const requireWorkspace = cache(async () => {
  const session = await getSession();
  if (!session.workspace) redirect("/onboarding");
  return session as typeof session & { workspace: { id: string; name: string } };
});

export const getProjects = cache(async (workspaceId: string) => {
  const { supabase } = await getSession();
  const { data } = await supabase
    .from("projects")
    .select("id, name, color, status")
    .eq("workspace_id", workspaceId)
    .neq("status", "archived")
    .order("created_at");
  return data ?? [];
});

export const getWorkspaceMembers = cache(async (workspaceId: string): Promise<Member[]> => {
  const { supabase } = await getSession();
  const { data: rows } = await supabase.from("workspace_members").select("user_id, role").eq("workspace_id", workspaceId);
  const ids = (rows ?? []).map((r) => r.user_id);
  if (ids.length === 0) return [];
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", ids);
  return (rows ?? []).map((r) => ({
    id: r.user_id,
    role: r.role,
    name: profiles?.find((p) => p.id === r.user_id)?.display_name || "Unnamed member",
  }));
});
