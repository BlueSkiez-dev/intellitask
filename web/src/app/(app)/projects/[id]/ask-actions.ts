"use server";

import { createClient } from "@/lib/supabase/server";
import { askProject, type Answer } from "@/lib/ai/ask";
import { PlanGenerationError } from "@/lib/ai/generate-plan";

const SOURCE_TEXT_BUDGET = 150_000; // characters of source text included per question

/**
 * Project AI Q&A (PRD 12.1 SHOULD; required by the product owner).
 * Context is read with the asker's own session, so row-level security limits it to what they can see (PRD 8.1, 4.4).
 */
export async function ask(projectId: string, question: string, history: { q: string; a: string }[]): Promise<{ ok: true; answer: Answer; note: string | null } | { ok: false; error: string }> {
  const q = question.trim();
  if (!q) return { ok: false, error: "Type a question first." };
  if (q.length > 1000) return { ok: false, error: "Keep questions under 1,000 characters." };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "AI answers need ANTHROPIC_API_KEY in web/.env.local." };

  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("id, name, summary, objective, workspace_id").eq("id", projectId).single();
  if (!project) return { ok: false, error: "You don't have access to this project." };

  const [{ data: tasks }, { data: comments }, { data: events }, { data: sources }, { data: members }] = await Promise.all([
    supabase.from("tasks").select("id, title, status, owner_id, due_date, status_reason, completion_note, description, expected_outcome, workstreams(name), source_id").eq("project_id", projectId),
    supabase.from("task_comments").select("task_id, author_id, body, created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(80),
    supabase.from("activity_events").select("event_type, actor_id, payload, created_at, task_id").eq("project_id", projectId).order("created_at", { ascending: false }).limit(80),
    supabase.from("sources").select("id, name, kind, extracted_text, created_at").eq("project_id", projectId),
    supabase.from("workspace_members").select("user_id").eq("workspace_id", project.workspace_id),
  ]);
  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const name = (id: string | null) => (id ? profiles?.find((p) => p.id === id)?.display_name ?? "Someone" : "Unassigned");
  const title = (id: string | null) => tasks?.find((t) => t.id === id)?.title ?? "a task";

  let budget = SOURCE_TEXT_BUDGET;
  const omitted: string[] = [];
  const sourceText = (sources ?? [])
    .map((s) => {
      const text = s.extracted_text ?? "";
      if (!text) {
        omitted.push(s.name);
        return `- source_id: ${s.id} | ${s.name} | content not available for Q&A (original PDF)`;
      }
      if (text.length > budget) {
        omitted.push(s.name);
        return `- source_id: ${s.id} | ${s.name} | content omitted (too long for one question)`;
      }
      budget -= text.length;
      return `<source source_id="${s.id}" name="${s.name.replace(/"/g, "'")}">\n${text}\n</source>`;
    })
    .join("\n");

  const context = [
    `Today: ${new Date().toISOString().slice(0, 10)}`,
    `Project: ${project.name}${project.summary ? `\nSummary: ${project.summary}` : ""}${project.objective ? `\nObjective: ${project.objective}` : ""}`,
    `Tasks:\n${(tasks ?? [])
      .map(
        (t) =>
          `- task_id: ${t.id} | ${t.title} | workstream: ${(t.workstreams as unknown as { name: string } | null)?.name ?? "none"} | status: ${t.status}${t.status_reason ? ` (${t.status_reason})` : ""} | owner: ${name(t.owner_id)} | due: ${t.due_date ?? "none"}${t.expected_outcome ? ` | done when: ${t.expected_outcome}` : ""}${t.description ? ` | ${t.description}` : ""}${t.completion_note ? ` | completion note: ${t.completion_note}` : ""}`,
      )
      .join("\n")}`,
    `Recent comments (newest first):\n${(comments ?? []).map((c) => `- ${c.created_at.slice(0, 10)} ${name(c.author_id)} on "${title(c.task_id)}": ${c.body}`).join("\n") || "- none"}`,
    `Recent activity (newest first):\n${(events ?? []).map((e) => `- ${e.created_at.slice(0, 10)} ${name(e.actor_id)} ${e.event_type} ${e.task_id ? `"${title(e.task_id)}" ` : ""}${JSON.stringify(e.payload)}`).join("\n") || "- none"}`,
    `Sources:\n${sourceText || "- none"}`,
  ].join("\n\n");

  try {
    const answer = await askProject({ question: q, history, context });
    // Only keep citations that point at real, visible records.
    const valid = answer.citations.filter((c) => (c.type === "task" ? tasks?.some((t) => t.id === c.id) : sources?.some((s) => s.id === c.id)));
    return { ok: true, answer: { ...answer, citations: valid }, note: omitted.length ? `Not searched: ${omitted.join(", ")}.` : null };
  } catch (error) {
    return { ok: false, error: error instanceof PlanGenerationError ? error.message : "Couldn't get an answer. Try again." };
  }
}
