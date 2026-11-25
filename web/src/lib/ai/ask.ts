import "server-only";
import { z } from "zod";
import { callStructured } from "@/lib/ai/claude";

export const AnswerSchema = z.object({
  answer: z.string().describe("A direct, plain answer in 1-5 short sentences or a short list. Use dates like '4 Dec'."),
  citations: z
    .array(z.object({ type: z.enum(["task", "source"]), id: z.string().describe("The exact task_id or source_id from the data."), label: z.string().describe("The task title or source name.") }))
    .describe("Every task or source the answer relies on."),
  coverage: z.enum(["complete", "partial", "insufficient"]).describe("insufficient = the project data doesn't contain the answer."),
});
export type Answer = z.infer<typeof AnswerSchema>;

// PRD 8.1: grounded in permitted project data only, transparent about gaps, no performance judgements.
const SYSTEM = `You answer questions about one team project using only the project data provided. The person asking can see all of this data; never mention anything outside it.

Rules:
- Ground every statement in the data. If the data doesn't contain the answer, say so plainly and set coverage to "insufficient". Never guess or invent tasks, people, dates or decisions.
- Cite every task (task_id) and source (source_id) you rely on, using the exact ids from the data.
- Distinguish facts recorded in the plan from your own inferences; label inferences ("this suggests…").
- Never rate, rank or judge individual people's effort or productivity. Describe work, not performance.
- Today's date is given; interpret "this week", "overdue" and so on against it.
- Be brief and direct, in plain sentence case. Write dates like "14 Dec", never YYYY-MM-DD.`;

export async function askProject(opts: { question: string; history: { q: string; a: string }[]; context: string }): Promise<Answer> {
  const prior = opts.history.slice(-4).map((h) => `Earlier question: ${h.q}\nEarlier answer: ${h.a}`).join("\n\n");
  const { data } = await callStructured({
    system: SYSTEM,
    schema: AnswerSchema,
    effort: "low",
    maxTokens: 4000,
    content: [
      { type: "text", text: `<project_data>\n${opts.context}\n</project_data>` },
      { type: "text", text: `${prior ? `${prior}\n\n` : ""}Question: ${opts.question}` },
    ],
  });
  return data;
}
