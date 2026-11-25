import Link from "next/link";
import { requireWorkspace, getWorkspaceMembers } from "@/lib/data";
import { Avatar } from "@/components/status";
import { markAllRead, markRead } from "./actions";

export const metadata = { title: "Notifications · Intellitask" };
export const instant = false;

export default async function NotificationsPage() {
  const { supabase, workspace, user } = await requireWorkspace();
  const [{ data: items }, members] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, kind, actor_id, project_id, task_id, summary, read_at, created_at, projects(name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    getWorkspaceMembers(workspace.id),
  ]);
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? "Someone";
  const unread = (items ?? []).filter((n) => !n.read_at).length;

  return (
    <main className="it-page">
      <div className="it-page-head">
        <h1 className="it-title1">Notifications</h1>
        {unread > 0 && (
          <form action={markAllRead} style={{ marginLeft: "auto" }}>
            <button className="it-btn it-btn--ghost">Mark all as read</button>
          </form>
        )}
      </div>
      <p className="it-body-sm it-muted" style={{ margin: "var(--it-space-2) 0 var(--it-space-6)" }}>
        {unread ? `${unread} unread` : "You're all caught up."}
      </p>

      {(items ?? []).length === 0 ? (
        <div className="it-empty">
          <h2 className="it-title3">Nothing yet</h2>
          <p className="it-secondary it-body-sm">You&apos;ll hear here when someone assigns you work, mentions you or moves your tasks.</p>
        </div>
      ) : (
        <div>
          {items!.map((n) => {
            const project = (n.projects as unknown as { name: string } | null)?.name;
            return (
              <form key={n.id} action={markRead}>
                <input type="hidden" name="id" value={n.id} />
                <input type="hidden" name="href" value={n.project_id ? `/projects/${n.project_id}${n.task_id ? `?task=${n.task_id}` : ""}` : "/"} />
                <button type="submit" className="it-row" style={{ height: "auto", minHeight: "var(--it-layout-row-height-default)", padding: "var(--it-space-2-5) var(--it-space-3-5)" }}>
                  <Avatar id={n.actor_id ?? "system"} name={nameOf(n.actor_id)} size="md" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: n.read_at ? 400 : 500 }}>
                      {nameOf(n.actor_id)} {n.summary}
                    </span>
                    <span className="it-caption">
                      {project ? `${project} · ` : ""}
                      {new Date(n.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                  {!n.read_at && <span aria-label="Unread" style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--it-semantic-text-primary)", flex: "none" }} />}
                </button>
              </form>
            );
          })}
        </div>
      )}
      <p className="it-caption" style={{ marginTop: "var(--it-space-8)" }}>
        <Link href="/focus">Go to My Focus</Link>
      </p>
    </main>
  );
}
