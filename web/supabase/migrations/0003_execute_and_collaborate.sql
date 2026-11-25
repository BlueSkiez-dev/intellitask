-- Slice 2: execute and collaborate.
-- Invitations (PRD WS-02), task execution fields (TSK-03, TSK-07), comments and mentions (COL-01, COL-02),
-- activity history (COL-04) and in-app notifications (NTF-01). Activity and notifications are written only
-- by security-definer triggers, so they are append-only for ordinary users.

-- ---------- Invitations ----------
create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role public.workspace_role not null default 'member' check (role <> 'owner'),
  token uuid not null unique default gen_random_uuid(),
  invited_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id),
  revoked_at timestamptz
);
create index on public.workspace_invitations (workspace_id);
alter table public.workspace_invitations enable row level security;
create policy "Admins read invitations" on public.workspace_invitations for select to authenticated using (public.is_workspace_admin(workspace_id));
create policy "Admins create invitations" on public.workspace_invitations for insert to authenticated
  with check (public.is_workspace_admin(workspace_id) and invited_by = (select auth.uid()));
create policy "Admins revoke invitations" on public.workspace_invitations for update to authenticated
  using (public.is_workspace_admin(workspace_id)) with check (public.is_workspace_admin(workspace_id));

-- Invitee-facing preview: only reveals what the invitation page needs.
create or replace function public.get_invitation(p_token uuid)
returns table (workspace_name text, inviter_name text, email text, role public.workspace_role, state text)
language sql stable security definer set search_path = '' as $$
  select w.name, coalesce(p.display_name, 'A teammate'), i.email, i.role,
         case when i.revoked_at is not null then 'revoked'
              when i.accepted_at is not null then 'accepted'
              when i.expires_at < now() then 'expired'
              else 'pending' end
  from public.workspace_invitations i
  join public.workspaces w on w.id = i.workspace_id
  left join public.profiles p on p.id = i.invited_by
  where i.token = p_token;
$$;

create or replace function public.accept_invitation(p_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare inv public.workspace_invitations; my_email text;
begin
  select * into inv from public.workspace_invitations where token = p_token for update;
  if inv.id is null then raise exception 'invalid'; end if;
  if inv.revoked_at is not null then raise exception 'revoked'; end if;
  if inv.accepted_at is not null then
    if inv.accepted_by = (select auth.uid()) then return inv.workspace_id; end if;
    raise exception 'used';
  end if;
  if inv.expires_at < now() then raise exception 'expired'; end if;
  select lower(u.email) into my_email from auth.users u where u.id = (select auth.uid());
  if my_email is distinct from lower(inv.email) then raise exception 'email_mismatch'; end if;

  insert into public.workspace_members (workspace_id, user_id, role) values (inv.workspace_id, (select auth.uid()), inv.role)
    on conflict (workspace_id, user_id) do nothing;
  update public.workspace_invitations set accepted_at = now(), accepted_by = (select auth.uid()) where id = inv.id;
  insert into public.activity_events (workspace_id, actor_id, event_type, payload)
    values (inv.workspace_id, (select auth.uid()), 'member_joined', jsonb_build_object('role', inv.role));
  return inv.workspace_id;
end;
$$;

-- ---------- Task execution fields ----------
alter table public.tasks
  add column status_reason text,
  add column completion_note text,
  add column completed_by uuid references auth.users (id);

-- ---------- Comments ----------
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references auth.users (id),
  body text not null check (char_length(body) between 1 and 5000),
  mentions uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index on public.task_comments (task_id, created_at);
alter table public.task_comments enable row level security;
create policy "Project members read comments" on public.task_comments for select to authenticated using (public.is_project_member(project_id));
create policy "Editors comment" on public.task_comments for insert to authenticated
  with check (public.can_edit_project(project_id) and author_id = (select auth.uid())
              and exists (select 1 from public.tasks t where t.id = task_id and t.project_id = project_id));
create policy "Authors edit own comments" on public.task_comments for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));

-- ---------- Activity: task-level history ----------
alter table public.activity_events add column task_id uuid references public.tasks (id) on delete cascade;
create index on public.activity_events (task_id, created_at);

-- ---------- Notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('assigned', 'mentioned', 'commented', 'status_changed', 'review_requested')),
  actor_id uuid references auth.users (id),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  summary text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "Read own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Mark own notifications read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Notify only people who can still see the project (PRD NTF-01: never expose private content).
create or replace function public.notify(p_user uuid, p_kind text, p_project uuid, p_task uuid, p_summary text)
returns void language plpgsql security definer set search_path = '' as $$
declare ws uuid;
begin
  if p_user is null or p_user = (select auth.uid()) then return; end if;
  if not exists (select 1 from public.project_members m where m.project_id = p_project and m.user_id = p_user) then return; end if;
  select workspace_id into ws from public.projects where id = p_project;
  insert into public.notifications (user_id, kind, actor_id, workspace_id, project_id, task_id, summary)
    values (p_user, p_kind, (select auth.uid()), ws, p_project, p_task, p_summary);
end;
$$;

create or replace function public.task_events()
returns trigger language plpgsql security definer set search_path = '' as $$
declare ws uuid; actor uuid := (select auth.uid());
begin
  select workspace_id into ws from public.projects where id = new.project_id;
  if tg_op = 'INSERT' then
    if new.owner_id is not null then
      perform public.notify(new.owner_id, 'assigned', new.project_id, new.id, 'assigned you “' || new.title || '”');
    end if;
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_assigned', jsonb_build_object('from', old.owner_id, 'to', new.owner_id));
    perform public.notify(new.owner_id, 'assigned', new.project_id, new.id, 'assigned you “' || new.title || '”');
  end if;
  if new.status is distinct from old.status then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_status_changed',
              jsonb_build_object('from', old.status, 'to', new.status, 'reason', new.status_reason));
    if new.status in ('blocked', 'in_review', 'completed') then
      perform public.notify(new.owner_id, 'status_changed', new.project_id, new.id,
        'moved “' || new.title || '” to ' || replace(new.status::text, '_', ' '));
    end if;
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_due_changed', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  return new;
end;
$$;

-- Keep completion fields consistent with status (PRD TSK-03, TSK-07).
create or replace function public.task_status_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := now(); new.completed_by := (select auth.uid());
  elsif new.status <> 'completed' and old.status = 'completed' then
    new.completed_at := null; new.completed_by := null; new.completion_note := null;
  end if;
  if new.status not in ('waiting', 'blocked') and new.status is distinct from old.status then
    new.status_reason := null;
  end if;
  return new;
end;
$$;

create trigger tasks_status_fields before update on public.tasks for each row execute function public.task_status_fields();
create trigger tasks_events_insert after insert on public.tasks for each row execute function public.task_events();
create trigger tasks_events_update after update on public.tasks for each row execute function public.task_events();

create or replace function public.comment_events()
returns trigger language plpgsql security definer set search_path = '' as $$
declare ws uuid; t public.tasks; m uuid;
begin
  select * into t from public.tasks where id = new.task_id;
  select workspace_id into ws from public.projects where id = new.project_id;
  insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
    values (ws, new.project_id, new.task_id, new.author_id, 'comment_added', jsonb_build_object('comment_id', new.id));
  foreach m in array new.mentions loop
    perform public.notify(m, 'mentioned', new.project_id, new.task_id, 'mentioned you on “' || t.title || '”');
  end loop;
  if t.owner_id is not null and not (t.owner_id = any (new.mentions)) then
    perform public.notify(t.owner_id, 'commented', new.project_id, new.task_id, 'commented on “' || t.title || '”');
  end if;
  return new;
end;
$$;
create trigger comments_events after insert on public.task_comments for each row execute function public.comment_events();

-- ---------- Grants ----------
revoke execute on function
  public.get_invitation(uuid), public.accept_invitation(uuid), public.notify(uuid, text, uuid, uuid, text),
  public.task_events(), public.task_status_fields(), public.comment_events()
from public, anon;
revoke execute on function public.notify(uuid, text, uuid, uuid, text), public.task_events(), public.task_status_fields(), public.comment_events() from authenticated;
grant execute on function public.get_invitation(uuid), public.accept_invitation(uuid) to authenticated;
