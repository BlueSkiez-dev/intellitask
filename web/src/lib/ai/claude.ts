import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { PlanGenerationError, type SourceInput } from "@/lib/ai/generate-plan";

export const MODEL = "claude-opus-5-5";

/** Source documents as content blocks; PDFs travel natively, text is wrapped with its source id. */
export function sourceBlocks(sources: SourceInput[]): Anthropic.Beta.BetaContentBlockParam[] {
  return sources.map((s) =>
    s.type === "pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: s.base64 }, title: `${s.name} [source_id: ${s.id}]` }
      : { type: "text", text: `<source source_id="${s.id}" name="${s.name.replace(/"/g, "'")}">\n${s.text}\n</source>` },
  );
}

/**
 * One structured-output call with refusal fallback and readable errors.
 * Streams, so long answers don't hit HTTP timeouts and callers can report progress:
 * onText receives the JSON written so far.
 */
export async function callStructured<T extends z.ZodType>(opts: {
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: T;
  effort: "low" | "medium" | "high";
  maxTokens?: number;
  onText?: (snapshot: string) => void;
}): Promise<{ data: z.infer<T>; model: string }> {
  const client = new Anthropic();
  let response;
  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
      messages: [{ role: "user", content: opts.content }],
    });
    if (opts.onText) stream.on("text", (_delta, snapshot) => opts.onText!(snapshot));
    response = await stream.finalMessage();
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new PlanGenerationError("The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in web/.env.local.");
    if (error instanceof Anthropic.RateLimitError) throw new PlanGenerationError("The AI service is busy right now. Try again in a minute.");
    if (error instanceof Anthropic.BadRequestError) throw new PlanGenerationError("The request couldn't be processed. A source may be too large or unreadable.");
    if (error instanceof Anthropic.APIError) throw new PlanGenerationError(`The AI service returned an error (${error.status}). Try again.`);
    throw new PlanGenerationError("Couldn't reach the AI service. Check your connection and try again.");
  }
  if (response.stop_reason === "refusal") throw new PlanGenerationError("The AI declined this request.");
  if (response.stop_reason === "max_tokens") throw new PlanGenerationError("The answer was too long to finish. Try a narrower request.");
  if (!response.parsed_output) throw new PlanGenerationError("The AI returned something that couldn't be read. Try again.");
  return { data: response.parsed_output as z.infer<T>, model: response.model };
}
