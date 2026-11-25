"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { publishBlockers, type ReviewPlan } from "@/lib/plan";

export async function saveDraft(proposalId: string, plan: ReviewPlan) {
  const supabase = await createClient();
  const { error } = await supabase.from("ai_proposals").update({ plan, updated_at: new Date().toISOString() }).eq("id", proposalId).eq("status", "draft");
  return { ok: !error };
}

export async function publishDraft(projectId: string, proposalId: string, plan: ReviewPlan): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const blockers = publishBlockers(plan);
  if (blockers.length) return { ok: false, error: blockers.join(" ") };

  // Removed tasks never reach the database; review-only flags are stripped.
  const publishable = {
    ...plan,
    workstreams: plan.workstreams
      .map((w) => ({
        ...w,
        tasks: w.tasks
          .filter((t) => !t.removed)
          .map((t) => (t.due.date && !/^\d{4}-\d{2}-\d{2}$/.test(t.due.date) ? { ...t, due: { ...t.due, date: null } } : t)),
      }))
      .filter((w) => w.tasks.length > 0),
  };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("publish_proposal", { p_proposal: proposalId, p_plan: publishable });
  if (error) {
    const msg = /lead/.test(error.message) ? "Only a project lead can publish this plan." : /already/.test(error.message) ? "This plan has already been published." : "Couldn't publish the plan. Try again.";
    return { ok: false, error: msg };
  }
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
  return { ok: true, count: data as number };
}

export async function discardDraft(projectId: string, proposalId: string) {
  const supabase = await createClient();
  await supabase.from("ai_proposals").update({ status: "discarded", updated_at: new Date().toISOString() }).eq("id", proposalId).eq("status", "draft");
  revalidatePath(`/projects/${projectId}`);
}
