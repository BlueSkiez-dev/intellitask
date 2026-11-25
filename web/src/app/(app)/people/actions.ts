"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/data";

export async function createInvite(email: string, role: "admin" | "member"): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { ok: false, error: "Enter a valid email address." };
  const { supabase, workspace, user } = await requireWorkspace();

  const { data: existing } = await supabase
    .from("workspace_invitations")
    .select("token")
    .eq("workspace_id", workspace.id)
    .eq("email", clean)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (existing) return { ok: true, token: existing.token };

  const { data, error } = await supabase
    .from("workspace_invitations")
    .insert({ workspace_id: workspace.id, email: clean, role, invited_by: user.id })
    .select("token")
    .single();
  if (error || !data) return { ok: false, error: "Only owners and admins can invite people." };
  revalidatePath("/people");
  return { ok: true, token: data.token };
}

export async function revokeInvite(id: string) {
  const { supabase } = await requireWorkspace();
  await supabase.from("workspace_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/people");
}
