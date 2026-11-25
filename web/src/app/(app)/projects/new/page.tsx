import Link from "next/link";
import { X } from "lucide-react";
import { requireWorkspace } from "@/lib/data";
import { createProject } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export const metadata = { title: "New project · Intellitask" };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { profile } = await requireWorkspace();
  const { error } = await searchParams;
  const first = profile?.display_name?.split(" ")[0];
  return (
    <main className="it-atmo it-atmo--warm it-focus-stage" style={{ flex: 1 }}>
      <Link href="/" className="it-btn it-btn--ghost it-focus-close">
        <X size={16} strokeWidth={1.5} aria-hidden="true" />
        Close
      </Link>
      <h1 className="it-display it-greeting">
        {first ? `Hello, ${first}.` : "Hello."}
        <span>What are we working on?</span>
      </h1>
      <form action={createProject} className="it-focus-card">
        <div className="it-stack" style={{ gap: "var(--it-space-4)" }}>
          <label className="it-field">
            <span className="it-field__label">Project name</span>
            <input className="it-input" name="name" placeholder="Northwind spring launch" required maxLength={120} autoFocus aria-invalid={!!error} />
            {error && (
              <span className="it-field__error" role="alert">
                {error}
              </span>
            )}
          </label>
          <label className="it-field">
            <span className="it-field__label">What is it, in a sentence? (optional)</span>
            <textarea className="it-input" name="summary" placeholder="Launch the spring range with a press event and sales materials." style={{ minHeight: 72 }} />
          </label>
        </div>
        <div className="it-row-flex" style={{ marginTop: "var(--it-space-5)" }}>
          <span className="it-caption">Next, you&apos;ll add the brief or meeting the plan should come from.</span>
          <SubmitButton className="it-btn it-btn--primary" style={{ marginLeft: "auto" }}>
            Create project
          </SubmitButton>
        </div>
      </form>
    </main>
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
