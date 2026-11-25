import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { PlanSchema, type GeneratedPlan } from "@/lib/plan";

export const PLAN_MODEL = "claude-opus-5-5";

// Grounding rules come straight from PRD section 8.1 (AI behaviour, quality and human oversight).
const SYSTEM = `You turn a team's source material (briefs, meeting notes, transcripts, documents) into a draft project plan that a human project lead will review before anyone else sees it.

Rules you must follow:
- Ground everything in the supplied sources and context. Never invent people, owners, commitments, decisions or dates.
- Distinguish what the source states from what you infer. origin "explicit" only when someone actually committed to the work; otherwise "inferred". Owner kind "explicit" only when the source assigns it.
- Map a person to a workspace member id only when the name clearly matches one listed member. If unsure or unmatched, leave member_id null and keep name_in_source. Never map to the wrong person.
- Dates: copy explicit dates as YYYY-MM-DD. Interpret relative phrases ("next Friday", "end of month") only when the source's own date or the user context makes the reference date reliable; otherwise mark status "ambiguous", leave date null and list candidate dates in options. Two sources disagreeing on a date is a conflict: raise a question.
- Every task needs evidence: the source_id from the source header, a locator (page, heading or timestamp range; "excerpt" if nothing better) and a short verbatim quote copied exactly.
- Don't turn non-actionable discussion into tasks. Merge repeated references to the same responsibility into one task. Avoid splitting simple work.
- Group tasks into workstreams named for this project's real areas of work, not generic categories. Every task belongs to exactly one workstream.
- Dependencies: only where the sources state or clearly imply an order. Never create cycles.
- Questions: raise unresolved owners, ambiguous or missing important dates, unclear deliverables and uncertain dependencies. Each question says why it matters. Prefer a question over a guess.
- Mark audio or text you can't make out as unclear rather than guessing.
- The summary is at most three short sentences (under 60 words) and states facts only. Put your own judgement about risk in insight, or null if nothing stands out. Never judge individual people's performance.
- Write in plain sentence case. Task titles start with a verb.`;

export type SourceInput =
  | { id: string; name: string; type: "text"; text: string }
  | { id: string; name: string; type: "pdf"; base64: string };

export type Member = { id: string; name: string };

export class PlanGenerationError extends Error {}

export async function generatePlan(opts: {
  projectName: string;
  projectSummary: string | null;
  context: string | null;
  sources: SourceInput[];
  members: Member[];
  today: string;
}): Promise<{ plan: GeneratedPlan; model: string }> {
  const client = new Anthropic();

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const s of opts.sources) {
    if (s.type === "pdf") {
      content.push({
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: s.base64 },
        title: `${s.name} [source_id: ${s.id}]`,
      });
    } else {
      content.push({ type: "text", text: `<source source_id="${s.id}" name="${s.name.replace(/"/g, "'")}">\n${s.text}\n</source>` });
    }
  }

  const members = opts.members.length ? opts.members.map((m) => `- ${m.name} (member_id: ${m.id})`).join("\n") : "- (no other members yet)";
  content.push({
    type: "text",
    text: [
      `Project: ${opts.projectName}`,
      opts.projectSummary ? `Project summary from the lead: ${opts.projectSummary}` : null,
      `Today's date (the reviewer's reference date, not necessarily the source's date): ${opts.today}`,
      `Workspace members:\n${members}`,
      opts.context ? `Context from the person submitting these sources:\n${opts.context}` : null,
      "Produce the draft plan from the sources above. For PDF documents, the source_id is in the document title.",
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  let response;
  try {
    response = await client.beta.messages.parse({
      model: PLAN_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", format: betaZodOutputFormat(PlanSchema) },
      messages: [{ role: "user", content }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new PlanGenerationError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in web/.env.local.");
    if (error instanceof Anthropic.RateLimitError) throw new PlanGenerationError("The AI service is busy right now. Try again in a minute.");
    if (error instanceof Anthropic.BadRequestError) throw new PlanGenerationError("The sources couldn't be processed. A file may be too large or unreadable.");
    if (error instanceof Anthropic.APIError) throw new PlanGenerationError(`The AI service returned an error (${error.status}). Try again.`);
    throw new PlanGenerationError("Couldn't reach the AI service. Check your connection and try again.");
  }

  if (response.stop_reason === "refusal") throw new PlanGenerationError("The AI declined to process these sources. Try different material.");
  if (response.stop_reason === "max_tokens") throw new PlanGenerationError("The sources produced more work than fits in one plan. Try fewer sources at a time.");
  if (!response.parsed_output) throw new PlanGenerationError("The AI returned a plan that couldn't be read. Try again.");
  return { plan: response.parsed_output, model: response.model };
}

/** Removes anything the model referenced that doesn't exist: unknown member ids, unknown sources, broken dependencies. */
export function sanitizePlan(plan: GeneratedPlan, memberIds: Set<string>, sourceIds: Set<string>): GeneratedPlan {
  const keys = new Set(plan.workstreams.flatMap((w) => w.tasks.map((t) => t.key)));
  const isDate = (d: string | null) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  return {
    ...plan,
    workstreams: plan.workstreams
      .map((w) => ({
        ...w,
        tasks: w.tasks.map((t) => ({
          ...t,
          owner: t.owner.member_id && !memberIds.has(t.owner.member_id) ? { ...t.owner, member_id: null } : t.owner,
          due: isDate(t.due.date)
            ? { ...t.due, options: t.due.options.filter(isDate) }
            : { ...t.due, date: null, options: t.due.options.filter(isDate), status: t.due.status === "none" ? ("none" as const) : ("ambiguous" as const) },
          depends_on: t.depends_on.filter((k) => k !== t.key && keys.has(k)),
          evidence: sourceIds.has(t.evidence.source_id) ? t.evidence : { ...t.evidence, source_id: [...sourceIds][0] ?? "" },
        })),
      }))
      .filter((w) => w.tasks.length > 0),
    // Date questions only offer real calendar dates; vague answers ("January") stay for the reviewer to type in.
    questions: plan.questions.map((q) => ({
      ...q,
      task_key: q.task_key && keys.has(q.task_key) ? q.task_key : null,
      options: q.kind === "due_date" ? q.options.filter(isDate) : q.options,
    })),
  };
}
