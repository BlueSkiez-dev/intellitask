import Link from "next/link";
import { ArrowRightLeft, CalendarClock, UserRound, MessageSquare, Sparkles, Users } from "lucide-react";
import { requireWorkspace, getProjects, getWorkspaceMembers } from "@/lib/data";
import { focusWindow } from "@/lib/dates";
import { describeEvent, categoryOf, timeAgo, type FeedCategory } from "@/lib/activity";
import { Avatar } from "@/components/status";
import { AttentionList, type AttentionItem } from "@/components/attention-list";

export const metadata = { title: "Team Pulse · Intellitask" };
export const instant = false;

const CATEGORIES: { key: "all" | FeedCategory; label: string }[] = [
  { key: "all", label: "All" },
  { key: "progress", label: "Progress" },
  { key: "blockers", label: "Blockers" },
  { key: "plans", label: "Plans" },
  { key: "people", label: "People" },
];

const icon = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;
function eventIcon(type: string) {
  if (type === "task_assigned") return <UserRound {...icon} />;
  if (type === "task_due_changed") return <CalendarClock {...icon} />;
  if (type === "task_status_changed") return <ArrowRightLeft {...icon} />;
  if (type === "comment_added") return <MessageSquare {...icon} />;
  if (type.startsWith("member_")) return <Users {...icon} />;
  return <Sparkles {...icon} />;
}

export default async function PulsePage({ searchParams }: { searchParams: Promise<{ project?: string; category?: string }> }) {
  const { project: projectFilter, category = "all" } = await searchParams;
  const { supabase, workspace } = await requireWorkspace();
  const [projects, members] = await Promise.all([getProjects(workspace.id), getWorkspaceMembers(workspace.id)]);
  const projectIds = projects.filter((p) => !projectFilter || p.id === projectFilter).map((p) => p.id);
  const { today, weekAgo } = focusWindow();

  const none = ["00000000-0000-0000-0000-000000000000"];
  const [{ data: tasks }, { data: events }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, status, owner_id, due_date, project_id, status_reason")
      .in("project_id", projectIds.length ? projectIds : none),
    supabase
      .from("activity_events")
      .select("id, actor_id, actor_kind, event_type, payload, created_at, project_id, task_id, tasks(title)")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(80),
  ]);

  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? "Someone";
  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.name ?? "";
  const taskHref = (projectId: string, taskId: string) => `/projects/${projectId}?task=${taskId}`;
  const open = (tasks ?? []).filter((t) => t.status !== "completed" && t.status !== "cancelled");

  // Needs attention (PRD PUL-02): every item says why it's here and links to where it's resolved.
  const attention: AttentionItem[] = [
    ...open
      .filter((t) => t.status === "blocked")
      .map((t) => ({ key: `b-${t.id}`, kind: "blocked" as const, title: t.title, why: t.status_reason ? `Blocked: ${t.status_reason}` : "Marked blocked with no reason given.", href: taskHref(t.project_id, t.id), project: projectName(t.project_id), reported: true })),
    ...open
      .filter((t) => t.due_date && t.due_date < today)
      .map((t) => ({ key: `o-${t.id}`, kind: "overdue" as const, title: t.title, why: `Was due ${new Date(t.due_date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.`, href: taskHref(t.project_id, t.id), project: projectName(t.project_id), reported: false })),
    ...open
      .filter((t) => t.status === "in_review")
      .map((t) => ({ key: `r-${t.id}`, kind: "review" as const, title: t.title, why: "Waiting for someone to review and accept it.", href: taskHref(t.project_id, t.id), project: projectName(t.project_id), reported: true })),
    ...open
      .filter((t) => t.status === "pending_approval")
      .map((t) => ({ key: `a-${t.id}`, kind: "review" as const, title: t.title, why: "Marked completed and waiting for approval from the others on it.", href: taskHref(t.project_id, t.id), project: projectName(t.project_id), reported: true })),
    ...open
      .filter((t) => !t.owner_id)
      .map((t) => ({ key: `u-${t.id}`, kind: "unassigned" as const, title: t.title, why: "Nobody owns this yet.", href: taskHref(t.project_id, t.id), project: projectName(t.project_id), reported: false })),
  ];

  const visibleEvents = (events ?? []).filter((e) => (!projectFilter || e.project_id === projectFilter) && (!e.project_id || projects.some((p) => p.id === e.project_id)));
  const lastWeek = visibleEvents.filter((e) => e.created_at >= weekAgo && e.event_type === "task_status_changed");
  const completed = lastWeek.filter((e) => (e.payload as { to?: string })?.to === "completed").length;
  const started = lastWeek.filter((e) => (e.payload as { to?: string })?.to === "in_motion").length;
  const blocked = open.filter((t) => t.status === "blocked").length;
  const feed = visibleEvents.filter((e) => category === "all" || categoryOf(e.event_type, (e.payload ?? {}) as Record<string, unknown>) === category).slice(0, 40);

  const qs = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { project: projectFilter, category, ...next };
    if (merged.project) p.set("project", merged.project);
    if (merged.category && merged.category !== "all") p.set("category", merged.category);
    const s = p.toString();
    return s ? `/pulse?${s}` : "/pulse";
  };

  return (
    <main className="it-page">
      <div className="it-page-head">
        <h1 className="it-title1">Team Pulse</h1>
      </div>
      <p className="it-reading" style={{ marginTop: "var(--it-space-3)" }}>
        In the last 7 days the team completed {completed} {completed === 1 ? "task" : "tasks"} and started {started}. {blocked} {blocked === 1 ? "task is" : "tasks are"} blocked and {open.length} {open.length === 1 ? "is" : "are"} open across {projectIds.length} {projectIds.length === 1 ? "project" : "projects"}.
      </p>

      <div className="it-row-flex" style={{ flexWrap: "wrap", margin: "var(--it-space-5) 0" }}>
        <Link href={qs({ project: undefined })} className={`it-tag${!projectFilter ? " it-tag--inverse" : ""}`}>
          All projects
        </Link>
        {projects.map((p) => (
          <Link key={p.id} href={qs({ project: p.id })} className={`it-tag${projectFilter === p.id ? " it-tag--inverse" : ""}`}>
            <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${p.color})` }} aria-hidden="true" />
            {p.name}
          </Link>
        ))}
      </div>

      {attention.length > 0 ? (
        <AttentionList items={attention} />
      ) : (
        <p className="it-body-sm it-secondary">Nothing needs attention right now.</p>
      )}

      <section style={{ marginTop: "var(--it-space-8)" }} aria-labelledby="progress-h">
        <h2 id="progress-h" className="it-title2">
          Progress by project
        </h2>
        <p className="it-ws-meta">Completed out of all tasks, not counting cancelled ones.</p>
        {projects
          .filter((p) => projectIds.includes(p.id))
          .map((p) => {
            const pt = (tasks ?? []).filter((t) => t.project_id === p.id && t.status !== "cancelled");
            const done = pt.filter((t) => t.status === "completed").length;
            const pb = pt.filter((t) => t.status === "blocked").length;
            const pct = pt.length ? (done / pt.length) * 100 : 0;
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="it-row" style={{ textDecoration: "none", color: "inherit" }}>
                <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${p.color})` }} aria-hidden="true" />
                <span className="it-row__title" style={{ flex: "0 1 260px" }}>
                  {p.name}
                </span>
                <span className="it-bar" style={{ flex: 1, background: "var(--it-semantic-bg-sunken-strong)" }} role="img" aria-label={`${done} of ${pt.length} done`}>
                  <i style={{ width: `${pct}%`, background: "var(--it-semantic-text-primary)" }} />
                </span>
                <span className="it-caption it-tnum" style={{ width: 170, textAlign: "right" }}>
                  {done} of {pt.length} done{pb ? ` · ${pb} blocked` : ""}
                </span>
              </Link>
            );
          })}
      </section>

      <section style={{ marginTop: "var(--it-space-8)" }} aria-labelledby="feed-h">
        <h2 id="feed-h" className="it-title2">
          What happened
        </h2>
        <div className="it-row-flex" style={{ margin: "var(--it-space-2) 0 var(--it-space-4)" }}>
          {CATEGORIES.map((c) => (
            <Link key={c.key} href={qs({ category: c.key })} className={`it-tag${category === c.key ? " it-tag--inverse" : ""}`}>
              {c.label}
            </Link>
          ))}
        </div>
        {feed.length === 0 ? (
          <p className="it-body-sm it-secondary">No activity in this view yet.</p>
        ) : (
          <div className="it-thread">
            {feed.map((e) => {
              const title = (e.tasks as unknown as { title: string } | null)?.title ?? null;
              const href = e.project_id ? (e.task_id ? taskHref(e.project_id, e.task_id) : `/projects/${e.project_id}`) : "/people";
              return (
                <Link key={e.id} href={href} className="it-comment" style={{ textDecoration: "none", color: "inherit", alignItems: "flex-start" }}>
                  {e.actor_kind === "user" && e.actor_id ? <Avatar id={e.actor_id} name={nameOf(e.actor_id)} /> : <span className="it-ai-dot" style={{ margin: 7 }} aria-hidden="true" />}
                  <span className="it-comment__body">
                    <span className="it-body-sm">
                      <b style={{ fontWeight: 600 }}>{e.actor_kind === "user" ? nameOf(e.actor_id) : "Intellitask"}</b> {describeEvent(e.event_type, (e.payload ?? {}) as Record<string, unknown>, nameOf, title)}
                    </span>
                    <span className="it-event" style={{ marginTop: 2 }}>
                      {eventIcon(e.event_type)}
                      <span>
                        {projectName(e.project_id) || workspace.name} · {timeAgo(e.created_at)}
                      </span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
