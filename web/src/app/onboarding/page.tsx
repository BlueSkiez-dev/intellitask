import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/data";
import { createWorkspace } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export const metadata = { title: "Set up your workspace · Intellitask" };
export const instant = false;

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  const { workspace, profile } = await getSession();
  const { error, new: another } = await searchParams;
  if (workspace && another !== "1") redirect("/");
  const first = profile?.display_name?.split(" ")[0];

  return (
    <main className="it-atmo it-atmo--warm it-focus-stage">
      <div className="it-wordmark">Intellitask</div>
      <form action={createWorkspace} className="it-focus-card it-focus-card--solid">
        {another === "1" && <input type="hidden" name="another" value="1" />}
        <div className="it-row-flex" style={{ justifyContent: "center", gap: 6, marginBottom: "var(--it-space-5)" }} aria-label="Step 1 of 2">
          <span style={{ width: 32, height: 3, borderRadius: 3, background: "var(--it-semantic-text-primary)" }} />
          <span style={{ width: 32, height: 3, borderRadius: 3, background: "var(--it-semantic-bg-sunken-strong)" }} />
        </div>
        <h1 className="it-title1" style={{ textAlign: "center" }}>
          {another === "1" ? "New workspace" : first ? `Welcome, ${first}.` : "Welcome."}
        </h1>
        <p className="it-secondary it-body-sm" style={{ textAlign: "center", margin: "var(--it-space-2) 0 var(--it-space-6)" }}>
          Name the space your team will share. You can invite people next.
        </p>
        <label className="it-field">
          <span className="it-field__label">Workspace name</span>
          <input className="it-input" name="name" placeholder="Northwind" required maxLength={80} autoFocus aria-invalid={!!error} />
          {error && (
            <span className="it-field__error" role="alert">
              {error}
            </span>
          )}
        </label>
        <SubmitButton className="it-btn it-btn--primary it-btn--lg" style={{ width: "100%", marginTop: "var(--it-space-6)" }}>
          Create workspace
        </SubmitButton>
        {another === "1" && (
          <Link href="/focus" className="it-btn it-btn--ghost" style={{ width: "100%", marginTop: "var(--it-space-2)" }}>
            Cancel
          </Link>
        )}
      </form>
    </main>
  );
}
