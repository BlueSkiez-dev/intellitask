import "server-only";
import { ChangeSetSchema, type ChangeSet } from "@/lib/plan";
import { callStructured, sourceBlocks } from "@/lib/ai/claude";
import type { SourceInput, Member } from "@/lib/ai/generate-plan";

export type ExistingTask = { id: string; title: string; status: string; owner: string | null; due_date: string | null; workstream: string | null; description: string | null };

// PRD 6.5 and 8.4: analyse new information against current work; propose, never overwrite.
const SYSTEM = `You compare new source material with a team's existing, published project plan and propose changes. A human reviews every change before anything is applied.

Rules you must follow:
- Only propose what the new sources support. Never invent people, owners, commitments or dates.
- new_task: work in the new sources that isn't already covered by an existing task.
- update_task: the new sources add or change a detail of an existing task (date, owner, scope). Fill only the fields that change; leave the others null.
- possible_duplicate: something in the new sources that looks like an existing task. Reference the existing task_id and describe the possible new task in proposed.
- conflict: the new sources contradict an existing task (for example a different date). Reference task_id, put the new value in proposed, and explain both sides in reason.
- Use the exact task_id values from the existing plan. Never invent ids.
- Owners: member_id only for a clear match with a listed workspace member; otherwise keep the name in owner_name_in_source.
- Dates: YYYY-MM-DD only when stated or reliably implied by the source's own date; otherwise leave null and raise a question.
- Every item needs evidence: the new source's source_id, a locator, and a short verbatim quote.
- Don't repeat things the existing plan already says. If the new material changes nothing, return no items.
- Raise questions for anything unresolved, each saying why it matters.
- Write in plain sentence case. In sentences, write dates like "14 Dec"; use YYYY-MM-DD only in date fields.`;

export async function generateChanges(opts: {
  projectName: string;
  existing: ExistingTask[];
  sources: SourceInput[];
  members: Member[];
  context: string | null;
  today: string;
  onText?: (snapshot: string) => void;
}): Promise<{ changes: ChangeSet; model: string }> {
  const plan = opts.existing
    .map((t) => `- task_id: ${t.id} | ${t.title} | status: ${t.status} | owner: ${t.owner ?? "unassigned"} | due: ${t.due_date ?? "none"} | workstream: ${t.workstream ?? "none"}${t.description ? ` | ${t.description}` : ""}`)
    .join("\n");
  const members = opts.members.map((m) => `- ${m.name} (member_id: ${m.id})`).join("\n") || "- (none)";
  const { data, model } = await callStructured({
    system: SYSTEM,
    schema: ChangeSetSchema,
    effort: "medium",
    onText: opts.onText,
    content: [
      ...sourceBlocks(opts.sources),
      {
        type: "text",
        text: [
          `Project: ${opts.projectName}`,
          `Today's date (reviewer's reference, not necessarily the source's date): ${opts.today}`,
          `Existing published plan:\n${plan}`,
          `Workspace members:\n${members}`,
          opts.context ? `Context from the person submitting:\n${opts.context}` : null,
          "Propose the change set for the new sources above. For PDF documents, the source_id is in the document title.",
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    ],
  });
  return { changes: data, model };
}

/** Drops references to tasks, members or sources that don't exist; invalid dates become null. */
export function sanitizeChanges(c: ChangeSet, taskIds: Set<string>, memberIds: Set<string>, sourceIds: Set<string>): ChangeSet {
  const isDate = (d: string | null) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  return {
    ...c,
    items: c.items
      .map((i) => ({
        ...i,
        task_id: i.task_id && taskIds.has(i.task_id) ? i.task_id : null,
        proposed: {
          ...i.proposed,
          due_date: isDate(i.proposed.due_date) ? i.proposed.due_date : null,
          owner_member_id: i.proposed.owner_member_id && memberIds.has(i.proposed.owner_member_id) ? i.proposed.owner_member_id : null,
        },
        evidence: sourceIds.has(i.evidence.source_id) ? i.evidence : { ...i.evidence, source_id: [...sourceIds][0] ?? "" },
      }))
      // An update or conflict without a real task to point at becomes a new task.
      .map((i) => (i.kind !== "new_task" && !i.task_id ? { ...i, kind: "new_task" as const } : i)),
    questions: c.questions.map((q) => ({ ...q, task_key: null, options: q.kind === "due_date" ? q.options.filter(isDate) : q.options })),
  };
}
