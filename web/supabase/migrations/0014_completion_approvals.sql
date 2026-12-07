-- Completion approvals, part 2 (asked for by the product owner, 7 Dec 2026).
-- Marking a task Completed when other people are on it (the owner and collaborators) moves it to Pending approval.
-- Everyone else on the task is asked to approve; once all have approved, it becomes Completed.
-- An approver can request changes instead, which sends it back to In motion with a reason.
-- With nobody else on the task, Completed works immediately, as before.
-- The database enforces this: a direct update to 'completed' can't skip outstanding approvals.

alter table public.tasks
  add column approval_requested_by uuid references auth.users (id) on delete set null,
  add column approval_requested_at timestamptz;

create table public.task_approvals (
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);
create index on public.task_approvals (user_id) where approved_at is null;
create index on public.task_approvals (project_id);
alter table public.task_approvals enable row level security;
create policy "Project members read approvals" on public.task_approvals for select to authenticated
  using (public.is_project_member(project_id));
-- No write policies: rows are written only by the functions below.

-- Who must approve: everyone on the task (owner and collaborators who are still in the project) except the person asking.
create or replace function public.task_approvers(p_task uuid, p_owner uuid, p_requester uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select x.u from (
    select p_owner as u
    union select c.user_id from public.task_collaborators c where c.task_id = p_task
  ) x
  where x.u is not null and x.u is distinct from p_requester
    and exists (select 1 from public.tasks t join public.project_members m on m.project_id = t.project_id
                where t.id = p_task and m.user_id = x.u);
$$;

-- Status rules, extending 0003. Runs before every task update.
create or replace function public.task_status_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
declare actor uuid := (select auth.uid());
begin
  if new.status in ('completed', 'pending_approval') and old.status not in ('completed', 'pending_approval') then
    -- Asking to complete: needs approval when anyone else is on the task.
    if exists (select 1 from public.task_approvers(new.id, new.owner_id, actor)) then
      new.status := 'pending_approval';
      new.approval_requested_by := actor;
      new.approval_requested_at := now();
    else
      new.status := 'completed';
    end if;
  elsif new.status = 'completed' and old.status = 'pending_approval' then
    -- Only completes once nobody is left to approve.
    if exists (select 1 from public.task_approvals a where a.task_id = new.id and a.approved_at is null) then
      new.status := 'pending_approval';
    end if;
  elsif new.status = 'pending_approval' and old.status = 'completed' then
    new.status := 'completed';
  end if;

  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := now();
    -- Credit the person who did the work, not the last approver.
    new.completed_by := coalesce(case when old.status = 'pending_approval' then old.approval_requested_by end, actor);
  elsif new.status <> 'completed' and old.status = 'completed' then
    new.completed_at := null; new.completed_by := null; new.completion_note := null;
  end if;
  if new.status <> 'pending_approval' then
    new.approval_requested_by := null; new.approval_requested_at := null;
  end if;
  if new.status not in ('waiting', 'blocked') and new.status is distinct from old.status then
    new.status_reason := null;
  end if;
  return new;
end;
$$;

-- Keeps the approver list in step with who's on the task, and completes the task when nobody is left to approve.
create or replace function public.sync_task_approvals(p_task uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tasks; u uuid;
begin
  select * into t from public.tasks where id = p_task;
  if t.id is null or t.status <> 'pending_approval' then return; end if;
  delete from public.task_approvals a
    where a.task_id = p_task
      and not exists (select 1 from public.task_approvers(p_task, t.owner_id, t.approval_requested_by) s where s = a.user_id);
  for u in select s from public.task_approvers(p_task, t.owner_id, t.approval_requested_by) s loop
    if not exists (select 1 from public.task_approvals where task_id = p_task and user_id = u) then
      insert into public.task_approvals (task_id, user_id, project_id) values (p_task, u, t.project_id);
      perform public.notify(u, 'review_requested', t.project_id, p_task, 'added you to “' || t.title || '”, which is waiting for your approval');
    end if;
  end loop;
  if not exists (select 1 from public.task_approvals where task_id = p_task and approved_at is null) then
    update public.tasks set status = 'completed' where id = p_task;
  end if;
end;
$$;

create or replace function public.task_approval_flow()
returns trigger language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if new.status = 'pending_approval' and old.status is distinct from 'pending_approval' then
    delete from public.task_approvals where task_id = new.id;
    for u in select s from public.task_approvers(new.id, new.owner_id, new.approval_requested_by) s loop
      insert into public.task_approvals (task_id, user_id, project_id) values (new.id, u, new.project_id);
      perform public.notify(u, 'review_requested', new.project_id, new.id, 'asked you to approve “' || new.title || '” as completed');
    end loop;
  elsif old.status = 'pending_approval' and new.status <> 'pending_approval' then
    delete from public.task_approvals where task_id = new.id;
  elsif new.status = 'pending_approval' and new.owner_id is distinct from old.owner_id then
    perform public.sync_task_approvals(new.id);
  end if;
  return null;
end;
$$;
create trigger tasks_approval_flow after update on public.tasks for each row execute function public.task_approval_flow();

create or replace function public.collaborator_approval_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.sync_task_approvals(coalesce(new.task_id, old.task_id));
  return null;
end;
$$;
create trigger task_collaborators_approval_sync after insert or delete on public.task_collaborators
  for each row execute function public.collaborator_approval_sync();

-- Approve. The last approval completes the task.
create or replace function public.approve_task_completion(p_task uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare t public.tasks; me uuid := (select auth.uid()); ws uuid;
begin
  select * into t from public.tasks where id = p_task for update;
  if t.id is null or t.status <> 'pending_approval' then raise exception 'not_pending'; end if;
  update public.task_approvals set approved_at = now() where task_id = p_task and user_id = me and approved_at is null;
  if not found then raise exception 'not_approver'; end if;
  select workspace_id into ws from public.projects where id = t.project_id;
  insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
    values (ws, t.project_id, p_task, me, 'task_completion_approved', '{}'::jsonb);
  if exists (select 1 from public.task_approvals where task_id = p_task and approved_at is null) then
    perform public.notify(t.approval_requested_by, 'status_changed', t.project_id, p_task, 'approved “' || t.title || '”');
    return 'approved';
  end if;
  update public.tasks set status = 'completed' where id = p_task;
  -- The owner already hears about completion from task_events; tell the requester when they aren't the owner.
  if t.approval_requested_by is distinct from t.owner_id then
    perform public.notify(t.approval_requested_by, 'status_changed', t.project_id, p_task, 'approved “' || t.title || '”. It''s now completed');
  end if;
  return 'completed';
end;
$$;

-- Request changes: back to In motion, with the reason logged and sent to the person who asked.
create or replace function public.request_task_changes(p_task uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tasks; me uuid := (select auth.uid()); ws uuid; why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into t from public.tasks where id = p_task for update;
  if t.id is null or t.status <> 'pending_approval' then raise exception 'not_pending'; end if;
  if not exists (select 1 from public.task_approvals where task_id = p_task and user_id = me) then raise exception 'not_approver'; end if;
  if why is null then raise exception 'reason_required'; end if;
  select workspace_id into ws from public.projects where id = t.project_id;
  insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
    values (ws, t.project_id, p_task, me, 'task_completion_changes_requested', jsonb_build_object('reason', left(why, 1000)));
  update public.tasks set status = 'in_motion' where id = p_task;
  perform public.notify(t.approval_requested_by, 'review_requested', t.project_id, p_task, 'requested changes on “' || t.title || '”: ' || left(why, 200));
end;
$$;

-- Approval requests and requested changes are emailed like assignments (on by default).
create or replace function public.wants_email(p_user uuid, p_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_kind
    when 'assigned' then coalesce(s.email_assigned, true)
    when 'review_requested' then coalesce(s.email_assigned, true)
    when 'mentioned' then coalesce(s.email_mentioned, true)
    when 'status_changed' then coalesce(s.email_status, false)
    when 'commented' then coalesce(s.email_comments, false)
    else false end
  from (select 1) one left join public.notification_settings s on s.user_id = p_user;
$$;

revoke execute on function public.task_approvers(uuid, uuid, uuid), public.task_status_fields(), public.sync_task_approvals(uuid),
  public.task_approval_flow(), public.collaborator_approval_sync(), public.wants_email(uuid, text)
  from public, anon, authenticated;
revoke execute on function public.approve_task_completion(uuid), public.request_task_changes(uuid, text) from public, anon;
grant execute on function public.approve_task_completion(uuid), public.request_task_changes(uuid, text) to authenticated;
