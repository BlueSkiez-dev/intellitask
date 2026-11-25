import { NextResponse, type NextRequest } from "next/server";
import mammoth from "mammoth";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { extensionOf } from "@/lib/sources";
import { generatePlan, sanitizePlan, PlanGenerationError, type SourceInput } from "@/lib/ai/generate-plan";
import { toReviewPlan, toReviewChangeSet } from "@/lib/plan";
import { generateChanges, sanitizeChanges } from "@/lib/ai/generate-changes";

export const maxDuration = 300;

const Body = z.object({ sourceIds: z.array(z.string().uuid()).min(1).max(20), context: z.string().max(4000).nullable() });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in again to continue." }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Add at least one source first." }, { status: 400 });
  const { sourceIds, context } = parsed.data;

  // Authorisation is enforced by row-level security; these reads only return what the user may see.
  const { data: canEdit } = await supabase.rpc("can_edit_project", { p: projectId });
  if (!canEdit) return NextResponse.json({ error: "You don't have edit access to this project." }, { status: 403 });
  const { data: project } = await supabase.from("projects").select("id, name, summary, workspace_id").eq("id", projectId).single();
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Plan generation needs an Anthropic API key. Add ANTHROPIC_API_KEY to web/.env.local and restart the dev server." }, { status: 503 });
  }

  const { data: sources } = await supabase.from("sources").select("id, name, kind, storage_path, extracted_text, status").eq("project_id", projectId).in("id", sourceIds);
  if (!sources?.length) return NextResponse.json({ error: "Those sources couldn't be found." }, { status: 404 });

  const { data: proposal, error: propErr } = await supabase
    .from("ai_proposals")
    .insert({ project_id: projectId, source_ids: sources.map((s) => s.id), context_note: context, status: "generating", created_by: user.id })
    .select("id")
    .single();
  if (propErr || !proposal) return NextResponse.json({ error: "Couldn't start plan generation. Try again." }, { status: 500 });

  const fail = async (message: string, status = 500) => {
    await supabase.from("ai_proposals").update({ status: "failed", error_reason: message, updated_at: new Date().toISOString() }).eq("id", proposal.id);
    return NextResponse.json({ error: message }, { status });
  };

  // Extract each source. A failure on one source doesn't stop the others (PRD SRC-01, SRC-02).
  const inputs: SourceInput[] = [];
  for (const s of sources) {
    if (s.kind === "text" && s.extracted_text) {
      inputs.push({ id: s.id, name: s.name, type: "text", text: s.extracted_text });
      continue;
    }
    if (!s.storage_path) continue;
    await supabase.from("sources").update({ status: "processing" }).eq("id", s.id);
    try {
      const { data: blob, error } = await supabase.storage.from("sources").download(s.storage_path);
      if (error || !blob) throw new Error("download");
      const buf = Buffer.from(await blob.arrayBuffer());
      const ext = extensionOf(s.name);
      if (ext === "pdf") {
        inputs.push({ id: s.id, name: s.name, type: "pdf", base64: buf.toString("base64") });
        await supabase.from("sources").update({ status: "ready" }).eq("id", s.id);
      } else {
        const text = ext === "docx" ? (await mammoth.extractRawText({ buffer: buf })).value : buf.toString("utf8");
        if (!text.trim()) throw new Error("empty");
        inputs.push({ id: s.id, name: s.name, type: "text", text });
        await supabase.from("sources").update({ status: "ready", extracted_text: text }).eq("id", s.id);
      }
    } catch {
      await supabase.from("sources").update({ status: "failed", error_reason: "Couldn't read this file. It may be damaged or password-protected." }).eq("id", s.id);
    }
  }
  if (inputs.length === 0) return fail("None of the sources could be read. Check the files and try again.", 422);

  const { data: memberRows } = await supabase.from("workspace_members").select("user_id").eq("workspace_id", project.workspace_id);
  const memberIds = (memberRows ?? []).map((m) => m.user_id);
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", memberIds.length ? memberIds : ["00000000-0000-0000-0000-000000000000"]);
  const members = (profiles ?? []).map((p) => ({ id: p.id, name: p.display_name || "Unnamed member" }));

  // A project with published work gets a change set, so existing tasks are never silently overwritten (PRD SRC-05).
  const { data: existing } = await supabase
    .from("tasks")
    .select("id, title, status, owner_id, due_date, description, workstreams(name)")
    .eq("project_id", projectId)
    .not("status", "eq", "cancelled");
  if (existing && existing.length > 0) {
    try {
      const { changes, model } = await generateChanges({
        projectName: project.name,
        existing: existing.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          owner: members.find((m) => m.id === t.owner_id)?.name ?? null,
          due_date: t.due_date,
          description: t.description,
          workstream: (t.workstreams as unknown as { name: string } | null)?.name ?? null,
        })),
        sources: inputs,
        members,
        context,
        today: new Date().toISOString().slice(0, 10),
      });
      const clean = sanitizeChanges(changes, new Set(existing.map((t) => t.id)), new Set(memberIds), new Set(inputs.map((i) => i.id)));
      await supabase.from("ai_proposals").update({ kind: "changes", status: "draft", plan: toReviewChangeSet(clean), model, updated_at: new Date().toISOString() }).eq("id", proposal.id);
      return NextResponse.json({ proposalId: proposal.id, kind: "changes" });
    } catch (error) {
      return fail(error instanceof PlanGenerationError ? error.message : "Couldn't analyse the new sources. Try again.", 502);
    }
  }

  try {
    const { plan, model } = await generatePlan({
      projectName: project.name,
      projectSummary: project.summary,
      context,
      sources: inputs,
      members,
      today: new Date().toISOString().slice(0, 10),
    });
    const clean = sanitizePlan(plan, new Set(memberIds), new Set(inputs.map((i) => i.id)));
    await supabase.from("ai_proposals").update({ status: "draft", plan: toReviewPlan(clean), model, updated_at: new Date().toISOString() }).eq("id", proposal.id);
    return NextResponse.json({ proposalId: proposal.id });
  } catch (error) {
    return fail(error instanceof PlanGenerationError ? error.message : "Plan generation failed. Try again.", 502);
  }
}
