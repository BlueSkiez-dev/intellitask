"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ReviewChangeSet } from "@/lib/plan";

export async function saveChangeDecisions(proposalId: string, changes: ReviewChangeSet) {
  const supabase = await createClient();
  const { error } = await supabase.from("ai_proposals").update({ plan: changes, updated_at: new Date().toISOString() }).eq("id", proposalId).eq("status", "draft");
  return { ok: !error };
}

/** Applies only the accepted items (PRD REV-04). The database function re-checks permissions and the draft state. */
export async function applyChanges(projectId: string, proposalId: string, changes: ReviewChangeSet): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const accepted = changes.items.filter((i) => i.decision === "accept");
  if (accepted.length === 0) return { ok: false, error: "Accept at least one change, or discard this set." };
  const supabase = await createClient();
  await supabase.from("ai_proposals").update({ plan: changes }).eq("id", proposalId).eq("status", "draft");
  const { data, error } = await supabase.rpc("apply_change_proposal", { p_proposal: proposalId, p_items: accepted });
  if (error) {
    const msg = error.message.includes("not_draft") ? "These changes were already applied or discarded." : error.message.includes("not_allowed") ? "You need edit access to apply changes." : "Couldn't apply the changes. Try again.";
    return { ok: false, error: msg };
  }
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
  return { ok: true, count: data as number };
}

export async function discardChanges(projectId: string, proposalId: string) {
  const supabase = await createClient();
  await supabase.from("ai_proposals").update({ status: "discarded", updated_at: new Date().toISOString() }).eq("id", proposalId).eq("status", "draft");
  revalidatePath(`/projects/${projectId}`);
}
