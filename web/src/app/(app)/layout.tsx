import { requireWorkspace, getProjects } from "@/lib/data";
import { Sidebar } from "@/components/sidebar";

// Every signed-in page reads the session, so it renders at request time.
// Streaming behind <Suspense> (Next.js "authentication with Cache Components") is a later optimisation.
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { workspace, supabase, user, profile } = await requireWorkspace();
  const [projects, { count: unread }] = await Promise.all([
    getProjects(workspace.id),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  return (
    <div className="it-shell">
      <Sidebar workspaceName={workspace.name} projects={projects} unread={unread ?? 0} me={{ id: user.id, name: profile?.display_name || user.email || "You" }} />
      <div className="it-main">{children}</div>
    </div>
  );
}
