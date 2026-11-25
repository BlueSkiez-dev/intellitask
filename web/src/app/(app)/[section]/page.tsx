import { notFound } from "next/navigation";
import Link from "next/link";

// Placeholder for navigation destinations outside slice 1. Each says honestly what's coming.
const SECTIONS: Record<string, { title: string; body: string }> = {
  timeline: { title: "Timeline", body: "Deadlines, milestones and dependencies over time. Coming in a later slice." },
};

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const s = SECTIONS[section];
  if (!s) notFound();
  return (
    <main className="it-page">
      <h1 className="it-title1">{s.title}</h1>
      <div className="it-empty">
        <h2 className="it-title3">Not built yet</h2>
        <p className="it-secondary it-body-sm" style={{ maxWidth: 420, margin: "var(--it-space-2) auto var(--it-space-5)" }}>
          {s.body}
        </p>
        <Link href="/" className="it-btn">
          Back to your project
        </Link>
      </div>
    </main>
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
