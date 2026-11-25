"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { requireWorkspace, WORKSPACE_COOKIE } from "@/lib/data";
import { sendInviteEmail, emailConfigured } from "@/lib/email";

export async function createInvite(
  email: string,
  role: "admin" | "member",
): Promise<{ ok: true; token: string; emailed: boolean; emailError?: string } | { ok: false; error: string }> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { ok: false, error: "Enter a valid email address." };
  const { supabase, workspace, user, profile } = await requireWorkspace();
  // Email the invitation when email is set up (PRD WS-02); the link always works as a fallback.
  const deliver = async (token: string) => {
    if (!emailConfigured()) return { emailed: false };
    const r = await sendInviteEmail({ to: clean, inviter: profile?.display_name || user.email || "A teammate", workspace: workspace.name, role, token });
    return r.ok ? { emailed: true } : { emailed: false, emailError: "The email couldn't be sent, so copy the link instead." };
  };

  const { data: existing } = await supabase
    .from("workspace_invitations")
    .select("token")
    .eq("workspace_id", workspace.id)
    .eq("email", clean)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (existing) return { ok: true, token: existing.token, ...(await deliver(existing.token)) };

  const { data, error } = await supabase
    .from("workspace_invitations")
    .insert({ workspace_id: workspace.id, email: clean, role, invited_by: user.id })
    .select("token")
    .single();
  if (error || !data) return { ok: false, error: "Only owners and admins can invite people." };
  revalidatePath("/people");
  return { ok: true, token: data.token, ...(await deliver(data.token)) };
}

export async function revokeInvite(id: string) {
  const { supabase } = await requireWorkspace();
  await supabase.from("workspace_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/people");
}

const MEMBER_ERRORS: Record<string, string> = {
  last_owner: "A workspace needs at least one owner. Make someone else an owner first.",
  owner_only: "Only an owner can change or remove an owner, or make someone an owner.",
  not_allowed: "Only owners and admins can change roles or remove people.",
  not_member: "That person isn't in this workspace any more.",
};
const memberError = (message?: string) => MEMBER_ERRORS[Object.keys(MEMBER_ERRORS).find((k) => message?.includes(k)) ?? ""] ?? "Couldn't make that change. Try again.";

/** Changes someone's workspace role (PRD WS-03). Rules are enforced in set_workspace_role. */
export async function changeWorkspaceRole(userId: string, role: "owner" | "admin" | "member"): Promise<{ ok: boolean; error?: string }> {
  if (!["owner", "admin", "member"].includes(role)) return { ok: false, error: "Unknown role." };
  const { supabase, workspace } = await requireWorkspace();
  const { error } = await supabase.rpc("set_workspace_role", { p_workspace: workspace.id, p_user: userId, p_role: role });
  revalidatePath("/people");
  return error ? { ok: false, error: memberError(error.message) } : { ok: true };
}

/** Removes someone from the workspace and all its projects; their open tasks become unassigned. */
export async function removeWorkspaceMember(userId: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase, workspace } = await requireWorkspace();
  const { error } = await supabase.rpc("remove_workspace_member", { p_workspace: workspace.id, p_user: userId });
  revalidatePath("/", "layout");
  return error ? { ok: false, error: memberError(error.message) } : { ok: true };
}

/** Leaves the current workspace, then opens another one (or onboarding if none is left). */
export async function leaveWorkspace(): Promise<{ ok: boolean; error?: string }> {
  const { supabase, workspace, user } = await requireWorkspace();
  const { error } = await supabase.rpc("remove_workspace_member", { p_workspace: workspace.id, p_user: user.id });
  if (error) return { ok: false, error: memberError(error.message) };
  const jar = await cookies();
  jar.delete(WORKSPACE_COOKIE);
  jar.delete("it_last_project");
  revalidatePath("/", "layout");
  redirect("/focus");
}
