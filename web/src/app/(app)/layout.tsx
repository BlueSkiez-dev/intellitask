import { Suspense } from "react";
import { requireWorkspace, getProjects } from "@/lib/data";
import { Sidebar } from "@/components/sidebar";

// The shell renders at once; everything that reads the session streams in behind <Suspense>
// (Next.js "authentication with Cache Components"), so navigating shows the page skeleton immediately.
export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="it-shell">
      <Suspense fallback={<nav className="it-sidebar" aria-label="Main" aria-busy="true" />}>
        <SidebarLoader />
      </Suspense>
      <div className="it-main">{children}</div>
    </div>
  );
}

async function SidebarLoader() {
  const { workspace, workspaces, supabase, user, profile } = await requireWorkspace();
  const [projects, { count: unread }] = await Promise.all([
    getProjects(workspace.id),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  return <Sidebar workspace={workspace} workspaces={workspaces} projects={projects} unread={unread ?? 0} me={{ id: user.id, name: profile?.display_name || user.email || "You" }} />;
}
