-- Task collaborators (PRD TSK-02): one accountable owner plus optional collaborators.
-- Collaborators don't become owners; adding one notifies them and is logged; they must be in the project.

create table public.task_collaborators (
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  added_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);
create index on public.task_collaborators (user_id);
create index on public.task_collaborators (project_id);
alter table public.task_collaborators enable row level security;

create policy "Project members read collaborators" on public.task_collaborators for select to authenticated
  using (public.is_project_member(project_id));
create policy "Editors add collaborators" on public.task_collaborators for insert to authenticated
  with check (public.can_edit_project(task_collaborators.project_id)
              and exists (select 1 from public.tasks t where t.id = task_collaborators.task_id and t.project_id = task_collaborators.project_id)
              and exists (select 1 from public.project_members m where m.project_id = task_collaborators.project_id and m.user_id = task_collaborators.user_id));
-- Editors can remove anyone; people can also take themselves off a task.
create policy "Editors or self remove collaborators" on public.task_collaborators for delete to authenticated
  using (public.can_edit_project(project_id) or user_id = (select auth.uid()));

-- The owner isn't also a collaborator.
create or replace function public.collaborator_not_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.tasks t where t.id = new.task_id and t.owner_id = new.user_id) then return null; end if;
  return new;
end;
$$;
create trigger task_collaborators_not_owner before insert on public.task_collaborators for each row execute function public.collaborator_not_owner();

create or replace function public.collaborator_events()
returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.tasks; ws uuid; r public.task_collaborators := coalesce(new, old);
begin
  select * into t from public.tasks where id = r.task_id;
  if t.id is null then return null; end if; -- task being deleted
  select workspace_id into ws from public.projects where id = r.project_id;
  if tg_op = 'INSERT' then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, r.project_id, r.task_id, (select auth.uid()), 'task_collaborator_added', jsonb_build_object('user_id', r.user_id));
    perform public.notify(r.user_id, 'assigned', r.project_id, r.task_id, 'added you as a collaborator on “' || t.title || '”');
  else
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, r.project_id, r.task_id, (select auth.uid()), 'task_collaborator_removed', jsonb_build_object('user_id', r.user_id));
  end if;
  return null;
end;
$$;
create trigger task_collaborators_events after insert or delete on public.task_collaborators for each row execute function public.collaborator_events();

-- Becoming the owner replaces being a collaborator.
create or replace function public.owner_drops_collaboration()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null and new.owner_id is distinct from old.owner_id then
    delete from public.task_collaborators where task_id = new.id and user_id = new.owner_id;
  end if;
  return new;
end;
$$;
create trigger tasks_owner_drops_collaboration after update of owner_id on public.tasks for each row execute function public.owner_drops_collaboration();

-- Leaving a project (or the workspace) ends collaborations in it.
create or replace function public.project_exit_drops_collaboration()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.task_collaborators where project_id = old.project_id and user_id = old.user_id;
  return old;
end;
$$;
create trigger project_members_drop_collaboration after delete on public.project_members for each row execute function public.project_exit_drops_collaboration();

revoke execute on function public.collaborator_not_owner(), public.collaborator_events(), public.owner_drops_collaboration(), public.project_exit_drops_collaboration()
  from public, anon, authenticated;
