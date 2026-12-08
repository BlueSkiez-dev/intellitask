-- Editing a task's title and description, and deleting tasks (asked for by the product owner, 8 Dec 2026).
-- Editors (project leads and members) could already update tasks; title and description changes now show in the task's history.
-- Deleting goes through delete_task(), so a record survives in the project's activity (the task's own history,
-- comments, approvals and notifications are removed with it) and the people on the task are told.

-- Title and description changes are logged, extending 0007. Otherwise unchanged.
create or replace function public.task_events()
returns trigger language plpgsql security definer set search_path = '' as $$
declare ws uuid; actor uuid := (select auth.uid()); lead uuid; msg text;
begin
  select workspace_id into ws from public.projects where id = new.project_id;
  if tg_op = 'INSERT' then
    if new.owner_id is not null then
      perform public.notify(new.owner_id, 'assigned', new.project_id, new.id, 'assigned you “' || new.title || '”');
    end if;
    return new;
  end if;
  if new.title is distinct from old.title then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_renamed', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.description is distinct from old.description then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_description_changed', jsonb_build_object('cleared', new.description is null));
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
      msg := 'moved “' || new.title || '” to ' || replace(new.status::text, '_', ' ');
      if new.owner_id is not null and new.owner_id is distinct from actor then
        perform public.notify(new.owner_id, 'status_changed', new.project_id, new.id, msg);
      else
        for lead in select m.user_id from public.project_members m where m.project_id = new.project_id and m.role = 'lead' loop
          perform public.notify(lead, 'status_changed', new.project_id, new.id, msg);
        end loop;
      end if;
    end if;
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_due_changed', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.start_date is distinct from old.start_date then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_start_changed', jsonb_build_object('from', old.start_date, 'to', new.start_date));
  end if;
  if new.is_milestone is distinct from old.is_milestone then
    insert into public.activity_events (workspace_id, project_id, task_id, actor_id, event_type, payload)
      values (ws, new.project_id, new.id, actor, 'task_milestone_changed', jsonb_build_object('to', new.is_milestone));
  end if;
  return new;
end;
$$;
revoke execute on function public.task_events() from public, anon, authenticated;

-- Delete a task. Only project editors. The owner and collaborators (except the person deleting) are told.
create or replace function public.delete_task(p_task uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tasks; me uuid := (select auth.uid()); ws uuid; u uuid;
begin
  select * into t from public.tasks where id = p_task for update;
  if t.id is null then raise exception 'not_found'; end if;
  if not public.can_edit_project(t.project_id) then raise exception 'not_allowed'; end if;
  select workspace_id into ws from public.projects where id = t.project_id;
  -- Kept at project level (no task_id), so it outlives the task.
  insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
    values (ws, t.project_id, me, 'task_deleted', jsonb_build_object('title', t.title, 'task_id', t.id));
  for u in select t.owner_id union select c.user_id from public.task_collaborators c where c.task_id = p_task loop
    perform public.notify(u, 'status_changed', t.project_id, null, 'deleted “' || t.title || '”');
  end loop;
  delete from public.tasks where id = p_task;
end;
$$;
revoke execute on function public.delete_task(uuid) from public, anon;
grant execute on function public.delete_task(uuid) to authenticated;
