import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/data";
import { Composer } from "./composer";

export const metadata = { title: "Create with Intelligence · Intellitask" };

export default async function CreatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await requireWorkspace();
  const { data: project } = await supabase.from("projects").select("id, name").eq("id", id).single();
  if (!project) notFound();
  const { data: canEdit } = await supabase.rpc("can_edit_project", { p: id });

  const hour = new Date().getHours();
  const part = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const first = profile?.display_name?.split(" ")[0];

  return (
    <main className="it-atmo it-atmo--warm it-focus-stage" style={{ flex: 1 }}>
      <Composer
        projectId={project.id}
        projectName={project.name}
        userId={user.id}
        canEdit={!!canEdit}
        greeting={`${part}${first ? `, ${first}` : ""}.`}
        aiConfigured={!!process.env.ANTHROPIC_API_KEY}
      />
    </main>
  );
}

// Per-user page: renders at request time (see (app)/layout.tsx).
export const instant = false;
