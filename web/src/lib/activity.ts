// Turns activity events (PRD COL-04, PUL-01) into short sentences. Shared by Team Pulse and the task panel.

const STATUS: Record<string, string> = {
  ready: "Ready",
  in_motion: "In Motion",
  waiting: "Waiting",
  blocked: "Blocked",
  in_review: "In Review",
  pending_approval: "Pending approval",
  completed: "Completed",
  cancelled: "Cancelled",
};

export type FeedCategory = "progress" | "blockers" | "plans" | "people";

export function categoryOf(type: string, payload: Record<string, unknown>): FeedCategory {
  if (type === "task_status_changed") return payload.to === "blocked" || payload.to === "waiting" ? "blockers" : "progress";
  if (type === "plan_published" || type === "project_created") return "plans";
  if (type.startsWith("member_") || type.startsWith("workspace_")) return "people";
  return "progress";
}

function shortDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Sentence after the actor's name, e.g. `completed "Pay venue deposit"`. */
export function describeEvent(type: string, p: Record<string, unknown>, nameOf: (id: string | null) => string, taskTitle?: string | null) {
  const t = taskTitle ? `“${taskTitle}”` : "a task";
  switch (type) {
    case "task_status_changed":
      if (p.to === "completed") return `completed ${t}`;
      if (p.to === "in_motion") return `started ${t}`;
      if (p.to === "pending_approval") return `marked ${t} as completed, pending approval`;
      return `moved ${t} to ${STATUS[String(p.to)] ?? p.to}${p.reason ? `: ${p.reason}` : ""}`;
    case "task_assigned":
      return p.to ? `assigned ${t} to ${nameOf(p.to as string)}` : `removed the owner of ${t}`;
    case "task_collaborator_added":
      return `added ${nameOf(p.user_id as string)} as a collaborator on ${t}`;
    case "task_collaborator_removed":
      return `removed ${nameOf(p.user_id as string)} as a collaborator on ${t}`;
    case "task_due_changed":
      return p.to ? `set ${t} due ${shortDate(String(p.to))}` : `cleared the due date of ${t}`;
    case "task_start_changed":
      return p.to ? `set ${t} to start ${shortDate(String(p.to))}` : `cleared the start date of ${t}`;
    case "task_milestone_changed":
      return p.to ? `marked ${t} as a milestone` : `unmarked ${t} as a milestone`;
    case "task_completion_approved":
      return `approved ${t} as completed`;
    case "task_completion_changes_requested":
      return `requested changes on ${t}${p.reason ? `: ${p.reason}` : ""}`;
    case "task_renamed":
      return `renamed “${p.from}” to “${p.to}”`;
    case "task_description_changed":
      return `${p.cleared ? "removed the description of" : "edited the description of"} ${t}`;
    case "task_deleted":
      return `deleted “${p.title}”`;
    case "comment_added":
      return `commented on ${t}`;
    case "plan_published":
      return `published a plan with ${p.task_count ?? "new"} tasks`;
    case "project_created":
      return `created the project`;
    case "member_added":
      return `added ${nameOf(p.user_id as string)} as ${p.role}`;
    case "member_removed":
      return `removed ${nameOf(p.user_id as string)} from the project`;
    case "member_role_changed":
      return `made ${nameOf(p.user_id as string)} ${p.to}`;
    case "member_joined":
      return `joined the workspace`;
    case "workspace_created":
      return `created the workspace`;
    case "workspace_role_changed":
      return `made ${nameOf(p.user_id as string)} ${p.to === "admin" ? "an admin" : p.to === "owner" ? "an owner" : "a member"} of the workspace`;
    case "workspace_member_removed":
      return `removed ${nameOf(p.user_id as string)} from the workspace`;
    case "workspace_member_left":
      return `left the workspace`;
    default:
      return type.replace(/_/g, " ");
  }
}

export function timeAgo(iso: string, now = Date.now()) {
  const s = (now - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
