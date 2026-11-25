import { z } from "zod";

// The structured plan Claude returns (PRD 7.4, 8.2, 8.3). Kept deliberately flat and
// explicit so every inferred field can be told apart from a stated one.

export const EvidenceSchema = z.object({
  source_id: z.string().describe("The id of the source the evidence comes from, exactly as given in the source header."),
  locator: z.string().describe("Where in the source: page, heading, or timestamp range. Use 'excerpt' if nothing more precise exists."),
  quote: z.string().describe("A short verbatim excerpt (under 40 words) copied exactly from the source."),
});

export const TaskSchema = z.object({
  key: z.string().describe("A short stable id for this task within the plan, e.g. 't1'."),
  title: z.string().describe("Verb-first action or deliverable, understandable without reading the source."),
  description: z.string().describe("One or two sentences of context. Empty string if nothing useful to add."),
  expected_outcome: z.string().nullable().describe("What done looks like, if the source makes it clear; otherwise null."),
  origin: z.enum(["explicit", "inferred"]).describe("explicit = someone committed to it in the source; inferred = implied but nobody committed."),
  confidence: z.enum(["high", "needs_confirmation", "unclear"]),
  owner: z.object({
    kind: z.enum(["explicit", "suggested", "none"]).describe("explicit = the source assigns it; suggested = contextual evidence only; none = no evidence."),
    member_id: z.string().nullable().describe("Workspace member id ONLY when the name matches a listed member unambiguously; otherwise null."),
    name_in_source: z.string().nullable().describe("The person or team named in the source, as written; null if none."),
  }),
  due: z.object({
    status: z.enum(["explicit", "interpreted", "ambiguous", "none"]),
    date: z.string().nullable().describe("YYYY-MM-DD only when explicit or reliably interpreted; otherwise null."),
    phrase: z.string().nullable().describe("The date wording used in the source, e.g. 'next Friday'; null if none."),
    options: z.array(z.string()).describe("For ambiguous dates, the candidate YYYY-MM-DD dates; otherwise empty."),
  }),
  depends_on: z.array(z.string()).describe("Keys of tasks that must finish before this one can proceed."),
  milestone: z.boolean().describe("true only for a checkpoint the source names as a milestone, launch, deadline event or go/no-go moment (e.g. 'Venue confirmed', 'Offsite day'); false for ordinary work."),
  evidence: EvidenceSchema,
  reasoning: z.string().describe("One sentence explaining why this is a task and how fields were derived, written for the reviewer."),
});

export const WorkstreamSchema = z.object({
  name: z.string().describe("A meaningful name for this project's area of work; never a generic category."),
  tasks: z.array(TaskSchema),
});

export const QuestionSchema = z.object({
  key: z.string(),
  kind: z.enum(["owner", "due_date", "scope", "dependency", "other"]),
  question: z.string().describe("A short, specific question for the reviewer."),
  why: z.string().describe("Why the answer matters for delivery, in one sentence."),
  task_key: z.string().nullable(),
  options: z.array(z.string()).describe("Candidate answers if they exist (e.g. dates); otherwise empty."),
});

export const PlanSchema = z.object({
  summary: z.string().describe("At most three short sentences, under 60 words: what the project is, key dates, and what must happen first."),
  insight: z.string().nullable().describe("One sentence on the most important risk or gap you noticed, or null. This is an AI judgement."),
  decisions: z.array(z.object({ text: z.string(), evidence: EvidenceSchema })).describe("Decisions already made in the sources. Tentative language is not a decision."),
  workstreams: z.array(WorkstreamSchema),
  questions: z.array(QuestionSchema).describe("Unresolved ownership, ambiguous dates, unclear scope or dependencies."),
});

export type Evidence = z.infer<typeof EvidenceSchema>;
export type GeneratedTask = z.infer<typeof TaskSchema>;
export type GeneratedPlan = z.infer<typeof PlanSchema>;

// Review state layered on top of the generated plan. Stored back in ai_proposals.plan.
export type ReviewTask = GeneratedTask & {
  confirmed: boolean;
  removed: boolean;
  edited: boolean;
};
export type ReviewWorkstream = { name: string; tasks: ReviewTask[] };
export type ReviewQuestion = z.infer<typeof QuestionSchema> & { resolved: boolean; dismissed_reason?: string | null };
export type ReviewPlan = Omit<GeneratedPlan, "workstreams" | "questions"> & {
  workstreams: ReviewWorkstream[];
  questions: ReviewQuestion[];
};

export function toReviewPlan(plan: GeneratedPlan): ReviewPlan {
  return {
    ...plan,
    workstreams: plan.workstreams.map((w) => ({
      name: w.name,
      tasks: w.tasks.map((t) => ({ ...t, confirmed: t.origin === "explicit" && t.confidence === "high", removed: false, edited: false })),
    })),
    questions: plan.questions.map((q) => ({ ...q, resolved: false, dismissed_reason: null })),
  };
}

export function isUnconfirmed(t: ReviewTask) {
  return !t.removed && !t.confirmed;
}

export function planCounts(plan: ReviewPlan) {
  const tasks = plan.workstreams.flatMap((w) => w.tasks).filter((t) => !t.removed);
  const toConfirm = tasks.filter((t) => !t.confirmed).length;
  const questions = plan.questions.filter((q) => !q.resolved).length;
  return { total: tasks.length, toConfirm, ready: tasks.length - toConfirm, questions };
}

// Validation that blocks publishing (PRD REV-01): only genuinely invalid data, never open questions.
export function publishBlockers(plan: ReviewPlan): string[] {
  const issues: string[] = [];
  const tasks = plan.workstreams.flatMap((w) => w.tasks).filter((t) => !t.removed);
  if (tasks.length === 0) issues.push("The plan has no tasks left to publish.");
  if (tasks.some((t) => !t.title.trim())) issues.push("Every task needs a title.");
  return issues;
}

// ---------- Change sets (PRD SRC-05, REV-04) ----------
// For an active project, new sources produce proposed changes against existing tasks, never silent edits.
// "Before" values are read from the database by the app, not trusted from the model.

export const ChangeItemSchema = z.object({
  key: z.string().describe("Short stable id within the change set, e.g. 'c1'."),
  kind: z
    .enum(["new_task", "update_task", "possible_duplicate", "conflict"])
    .describe("new_task = work not in the plan; update_task = new info changes an existing task; possible_duplicate = looks like an existing task; conflict = the new source contradicts an existing task."),
  task_id: z.string().nullable().describe("The existing task's id (from the current plan list) for update_task, possible_duplicate and conflict; null for new_task."),
  workstream: z.string().nullable().describe("For new_task and possible_duplicate: an existing workstream name if it fits, otherwise a new meaningful name."),
  proposed: z.object({
    title: z.string().nullable().describe("New title, or for update/conflict only if the title itself should change; otherwise null."),
    description: z.string().nullable(),
    due_date: z.string().nullable().describe("YYYY-MM-DD only when the new source states or reliably implies it; otherwise null."),
    owner_member_id: z.string().nullable().describe("Workspace member id only for a clear name match; otherwise null."),
    owner_name_in_source: z.string().nullable(),
  }),
  reason: z.string().describe("One sentence for the reviewer: what the new source says and why this change follows."),
  confidence: z.enum(["high", "needs_confirmation", "unclear"]),
  evidence: EvidenceSchema,
});

export const ChangeSetSchema = z.object({
  summary: z.string().describe("At most two sentences: what the new material adds or changes."),
  items: z.array(ChangeItemSchema),
  questions: z.array(QuestionSchema),
});

export type ChangeItem = z.infer<typeof ChangeItemSchema>;
export type ChangeSet = z.infer<typeof ChangeSetSchema>;
/** Stored form: each item carries the reviewer's decision. Duplicates default to rejected, everything else to accepted. */
export type ReviewChangeSet = { type: "changes"; summary: string; items: (ChangeItem & { decision: "accept" | "reject" })[]; questions: ChangeSet["questions"] };

export function toReviewChangeSet(c: ChangeSet): ReviewChangeSet {
  return { type: "changes", summary: c.summary, questions: c.questions, items: c.items.map((i) => ({ ...i, decision: i.kind === "possible_duplicate" ? "reject" : "accept" })) };
}
