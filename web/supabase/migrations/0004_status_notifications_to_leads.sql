-- When the owner changes their own task's status (Blocked, In Review, Completed), notify the project
-- leads instead of the owner, so completion and blockers reach someone (PRD TSK-07, PUL-02).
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
  return new;
end;
$$;
revoke execute on function public.task_events() from public, anon, authenticated;
