"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/data";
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
