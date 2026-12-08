"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Assigns or unassigns a published task's owner (PRD TSK-02). Row-level security enforces edit rights. */
export async function assignTaskOwner(projectId: string, taskId: string, ownerId: string | null): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();

  if (ownerId) {
    // An owner must be able to see the project. Leads can add workspace members to it.
    const { data: isMember } = await supabase.from("project_members").select("user_id").eq("project_id", projectId).eq("user_id", ownerId).maybeSingle();
    if (!isMember) {
      const { error } = await supabase.from("project_members").insert({ project_id: projectId, user_id: ownerId, role: "member" });
      if (error) return { ok: false, error: "Only a project lead can assign someone who isn't in this project yet." };
    }
  }

  const { error } = await supabase.from("tasks").update({ owner_id: ownerId }).eq("id", taskId).eq("project_id", projectId);
  if (error) return { ok: false, error: "Couldn't change the owner. You may not have edit access." };
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

/** Adds a collaborator (PRD TSK-02). Like owners, they must be in the project; leads can add workspace members to it. */
export async function addCollaborator(projectId: string, taskId: string, userId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: isMember } = await supabase.from("project_members").select("user_id").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
  if (!isMember) {
    const { error } = await supabase.from("project_members").insert({ project_id: projectId, user_id: userId, role: "member" });
    if (error) return { ok: false, error: "Only a project lead can add someone who isn't in this project yet." };
  }
  const { error } = await supabase.from("task_collaborators").insert({ task_id: taskId, project_id: projectId, user_id: userId });
  if (error && error.code !== "23505") return { ok: false, error: "Couldn't add the collaborator. You may not have edit access." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  return { ok: true };
}

export async function removeCollaborator(projectId: string, taskId: string, userId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("task_collaborators").delete().eq("task_id", taskId).eq("user_id", userId);
  if (error) return { ok: false, error: "Couldn't remove the collaborator." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  return { ok: true };
}

const STATUSES = ["ready", "in_motion", "waiting", "blocked", "in_review", "pending_approval", "completed", "cancelled"] as const;
type Status = (typeof STATUSES)[number];

/** Changes execution status (PRD TSK-03). Waiting and Blocked carry a reason; triggers log history and notify. */
export async function setTaskStatus(projectId: string, taskId: string, status: Status, reason?: string | null): Promise<{ ok: boolean; error?: string }> {
  if (!STATUSES.includes(status)) return { ok: false, error: "Unknown status." };
  const supabase = await createClient();
  const patch: Record<string, unknown> = { status };
  if (status === "waiting" || status === "blocked") patch.status_reason = reason?.trim() || null;
  const { error } = await supabase.from("tasks").update(patch).eq("id", taskId).eq("project_id", projectId);
  if (error) return { ok: false, error: "Couldn't change the status. You may not have edit access." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  return { ok: true };
}

const APPROVAL_ERRORS: Record<string, string> = {
  not_pending: "This task isn't waiting for approval any more.",
  not_approver: "Only people on the task can approve it.",
  reason_required: "Say what needs to change.",
};
const approvalError = (message: string | undefined, fallback: string) => APPROVAL_ERRORS[Object.keys(APPROVAL_ERRORS).find((k) => message?.includes(k)) ?? ""] ?? fallback;

/** Approves a task someone marked as completed. The last approval completes it (migration 0014). */
export async function approveCompletion(projectId: string, taskId: string): Promise<{ ok: boolean; completed?: boolean; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("approve_task_completion", { p_task: taskId });
  if (error) return { ok: false, error: approvalError(error.message, "Couldn't approve the task.") };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  return { ok: true, completed: data === "completed" };
}

/** Sends a task back to In motion with a reason for the person who marked it completed. */
export async function requestChanges(projectId: string, taskId: string, reason: string): Promise<{ ok: boolean; error?: string }> {
  if (!reason.trim()) return { ok: false, error: APPROVAL_ERRORS.reason_required };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_task_changes", { p_task: taskId, p_reason: reason.trim().slice(0, 1000) });
  if (error) return { ok: false, error: approvalError(error.message, "Couldn't send the task back.") };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  return { ok: true };
}

const isoDate = (v: string | null | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

export async function setTaskFields(
  projectId: string,
  taskId: string,
  fields: { due_date?: string | null; start_date?: string | null; is_milestone?: boolean; completion_note?: string | null; status_reason?: string | null },
) {
  const supabase = await createClient();
  const patch: Record<string, unknown> = {};
  if ("due_date" in fields) patch.due_date = isoDate(fields.due_date);
  if ("start_date" in fields) patch.start_date = isoDate(fields.start_date);
  if ("is_milestone" in fields) patch.is_milestone = !!fields.is_milestone;
  if ("completion_note" in fields) patch.completion_note = fields.completion_note?.trim() || null;
  if ("status_reason" in fields) patch.status_reason = fields.status_reason?.trim() || null;
  const { error } = await supabase.from("tasks").update(patch).eq("id", taskId).eq("project_id", projectId);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  revalidatePath("/timeline");
  return { ok: !error };
}

/** Edits a task's title and description. History records both (migration 0015). */
export async function editTaskText(projectId: string, taskId: string, title: string, description: string): Promise<{ ok: boolean; error?: string }> {
  const t = title.trim();
  if (!t) return { ok: false, error: "Give the task a title." };
  if (t.length > 300) return { ok: false, error: "Keep the title under 300 characters." };
  if (description.length > 10000) return { ok: false, error: "Keep the description under 10,000 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({ title: t, description: description.trim() || null })
    .eq("id", taskId)
    .eq("project_id", projectId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: "Couldn't save. You may not have edit access." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  revalidatePath("/timeline");
  revalidatePath("/tasks");
  return { ok: true };
}

/** Deletes a task, with its comments and history. A record stays in the project's activity (migration 0015). */
export async function deleteTask(projectId: string, taskId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_task", { p_task: taskId });
  if (error) return { ok: false, error: error.message.includes("not_allowed") ? "Only project leads and members can delete tasks." : "Couldn't delete the task." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  revalidatePath("/timeline");
  revalidatePath("/tasks");
  revalidatePath("/pulse");
  return { ok: true };
}

/** Moves a task on the Timeline (PRD TIM-01): updates the task itself, so history follows. */
export async function setTaskDates(projectId: string, taskId: string, start: string | null, due: string | null): Promise<{ ok: boolean; error?: string }> {
  const s = isoDate(start);
  const d = isoDate(due);
  if (s && d && s > d) return { ok: false, error: "The start date must be on or before the due date." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ start_date: s, due_date: d }).eq("id", taskId).eq("project_id", projectId).select("id");
  if (error || !data?.length) return { ok: false, error: "Couldn't change the dates. You may not have edit access." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/focus");
  revalidatePath("/timeline");
  return { ok: true };
}

export type TaskDetail = {
  task: {
    id: string;
    title: string;
    description: string | null;
    expected_outcome: string | null;
    status: Status;
    status_reason: string | null;
    completion_note: string | null;
    due_date: string | null;
    owner_id: string | null;
    origin: string;
    source_quote: string | null;
    source_locator: string | null;
    source_name: string | null;
    depends_on: { id: string; title: string; status: Status }[];
    approval_requested_by: string | null;
    approval_requested_at: string | null;
  };
  approvals: { user_id: string; approved_at: string | null }[];
  timeline: (
    | { kind: "comment"; id: string; at: string; author: string | null; body: string; mentions: string[]; edited: boolean }
    | { kind: "event"; id: string; at: string; actor: string | null; actorKind: string; type: string; payload: Record<string, unknown> }
  )[];
};

export async function getTaskDetail(projectId: string, taskId: string): Promise<TaskDetail | null> {
  const supabase = await createClient();
  const { data: t } = await supabase
    .from("tasks")
    .select("id, title, description, expected_outcome, status, status_reason, completion_note, due_date, owner_id, origin, source_quote, source_locator, source_id, approval_requested_by, approval_requested_at")
    .eq("id", taskId)
    .eq("project_id", projectId)
    .single();
  if (!t) return null;
  const [{ data: source }, { data: deps }, { data: comments }, { data: events }, { data: approvals }] = await Promise.all([
    t.source_id ? supabase.from("sources").select("name").eq("id", t.source_id).single() : Promise.resolve({ data: null }),
    supabase.from("task_dependencies").select("predecessor_id, tasks!task_dependencies_predecessor_id_fkey(id, title, status)").eq("successor_id", taskId),
    supabase.from("task_comments").select("id, author_id, body, mentions, created_at, edited_at").eq("task_id", taskId).order("created_at"),
    supabase.from("activity_events").select("id, actor_id, actor_kind, event_type, payload, created_at").eq("task_id", taskId).neq("event_type", "comment_added").order("created_at"),
    supabase.from("task_approvals").select("user_id, approved_at, created_at").eq("task_id", taskId).order("created_at"),
  ]);
  return {
    task: {
      ...t,
      status: t.status as Status,
      source_name: (source as { name: string } | null)?.name ?? null,
      depends_on: (deps ?? []).map((d) => d.tasks as unknown as { id: string; title: string; status: Status }).filter(Boolean),
    },
    approvals: (approvals ?? []).map((a) => ({ user_id: a.user_id, approved_at: a.approved_at })),
    timeline: [
      ...(comments ?? []).map((c) => ({ kind: "comment" as const, id: c.id, at: c.created_at, author: c.author_id, body: c.body, mentions: c.mentions ?? [], edited: !!c.edited_at })),
      ...(events ?? []).map((e) => ({ kind: "event" as const, id: String(e.id), at: e.created_at, actor: e.actor_id, actorKind: e.actor_kind, type: e.event_type, payload: (e.payload ?? {}) as Record<string, unknown> })),
    ].sort((a, b) => a.at.localeCompare(b.at)),
  };
}

/** Adds a task comment (PRD COL-01/02). Mentions are limited to people with access to the project. */
export async function addComment(projectId: string, taskId: string, body: string, mentions: string[]): Promise<{ ok: boolean; error?: string }> {
  const text = body.trim();
  if (!text) return { ok: false, error: "Write something first." };
  if (text.length > 5000) return { ok: false, error: "Keep comments under 5,000 characters." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in again to comment." };
  const { data: members } = await supabase.from("project_members").select("user_id").eq("project_id", projectId);
  const allowed = new Set((members ?? []).map((m) => m.user_id));
  const { error } = await supabase
    .from("task_comments")
    .insert({ task_id: taskId, project_id: projectId, author_id: user.id, body: text, mentions: [...new Set(mentions)].filter((m) => allowed.has(m)) });
  if (error) return { ok: false, error: "Couldn't post the comment. You may not have edit access." };
  return { ok: true };
}

/** Edits the author's own comment (PRD COL-01). RLS and a trigger allow only text and mentions to change. */
export async function editComment(projectId: string, commentId: string, body: string, mentions: string[]): Promise<{ ok: boolean; error?: string }> {
  const text = body.trim();
  if (!text) return { ok: false, error: "A comment can't be empty. Delete it instead." };
  if (text.length > 5000) return { ok: false, error: "Keep comments under 5,000 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("task_comments").update({ body: text, mentions: [...new Set(mentions)] }).eq("id", commentId).eq("project_id", projectId).select("id");
  if (error || !data?.length) return { ok: false, error: "Couldn't save the edit. You can only edit your own comments." };
  return { ok: true };
}

export async function deleteComment(projectId: string, commentId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("task_comments").delete().eq("id", commentId).eq("project_id", projectId).select("id");
  if (error || !data?.length) return { ok: false, error: "Couldn't delete the comment. You can only delete your own comments." };
  return { ok: true };
}

type ProjectRole = "lead" | "member" | "viewer";
const ROLES: ProjectRole[] = ["lead", "member", "viewer"];

function membershipError(message: string | undefined) {
  if (message?.includes("last_lead")) return "A project needs at least one lead. Make someone else a lead first.";
  return "Only a project lead can change who's in this project.";
}

/** Project membership management (PRD PR-02). RLS limits these writes to project leads and workspace admins. */
export async function addProjectMember(projectId: string, userId: string, role: ProjectRole) {
  if (!ROLES.includes(role)) return { ok: false, error: "Unknown role." };
  const supabase = await createClient();
  const { error } = await supabase.from("project_members").insert({ project_id: projectId, user_id: userId, role });
  revalidatePath(`/projects/${projectId}`);
  return error ? { ok: false, error: membershipError(error.message) } : { ok: true };
}

export async function setProjectRole(projectId: string, userId: string, role: ProjectRole) {
  if (!ROLES.includes(role)) return { ok: false, error: "Unknown role." };
  const supabase = await createClient();
  const { error } = await supabase.from("project_members").update({ role }).eq("project_id", projectId).eq("user_id", userId);
  revalidatePath(`/projects/${projectId}`);
  return error ? { ok: false, error: membershipError(error.message) } : { ok: true };
}

export async function removeProjectMember(projectId: string, userId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("project_members").delete().eq("project_id", projectId).eq("user_id", userId);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
  return error ? { ok: false, error: membershipError(error.message) } : { ok: true };
}
