-- Slice 5: Timeline (PRD TIM-01).
-- Milestones are tasks with a flag, so they keep an owner, status and history.
-- Start-date and milestone changes are logged like due-date changes (timeline edits update the task itself).

alter table public.tasks add column is_milestone boolean not null default false;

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

-- Publishing carries the AI's milestone flag through (PRD AI-01). Otherwise unchanged from 0001.
create or replace function public.publish_proposal(p_proposal uuid, p_plan jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  prop public.ai_proposals;
  proj public.projects;
  ws jsonb; t jsonb; dep text;
  ws_id uuid; task_id uuid; owner uuid;
  key_map jsonb := '{}'::jsonb;
  n int := 0; ws_order int := 0; t_order int;
begin
  select * into prop from public.ai_proposals where id = p_proposal for update;
  if prop.id is null then raise exception 'Proposal not found'; end if;
  if not public.is_project_lead(prop.project_id) then raise exception 'Only a project lead can publish'; end if;
  if prop.status <> 'draft' then raise exception 'This plan has already been published or discarded'; end if;
  select * into proj from public.projects where id = prop.project_id;

  for ws in select * from jsonb_array_elements(p_plan -> 'workstreams') loop
    if jsonb_array_length(coalesce(ws -> 'tasks', '[]'::jsonb)) = 0 then continue; end if;
    insert into public.workstreams (project_id, name, sort_order)
      values (prop.project_id, ws ->> 'name', ws_order) returning id into ws_id;
    ws_order := ws_order + 1; t_order := 0;
    for t in select * from jsonb_array_elements(ws -> 'tasks') loop
      owner := nullif(t #>> '{owner,member_id}', '')::uuid;
      if owner is not null and not exists (select 1 from public.project_members pm where pm.project_id = prop.project_id and pm.user_id = owner)
         and exists (select 1 from public.workspace_members wm where wm.workspace_id = proj.workspace_id and wm.user_id = owner) then
        insert into public.project_members (project_id, user_id, role) values (prop.project_id, owner, 'member') on conflict do nothing;
      elsif owner is not null and not exists (select 1 from public.workspace_members wm where wm.workspace_id = proj.workspace_id and wm.user_id = owner) then
        owner := null;
      end if;
      insert into public.tasks (project_id, workstream_id, title, description, expected_outcome, owner_id, due_date, is_milestone,
                                sort_order, origin, source_id, source_locator, source_quote, proposal_id, created_by)
        values (prop.project_id, ws_id, t ->> 'title', nullif(t ->> 'description', ''), nullif(t ->> 'expected_outcome', ''), owner,
                nullif(t #>> '{due,date}', '')::date, coalesce((t ->> 'milestone')::boolean, false), t_order,
                case when t ->> 'origin' = 'explicit' then 'ai_explicit' else 'ai_inferred' end,
                nullif(t #>> '{evidence,source_id}', '')::uuid, nullif(t #>> '{evidence,locator}', ''), nullif(t #>> '{evidence,quote}', ''),
                prop.id, (select auth.uid()))
        returning id into task_id;
      key_map := key_map || jsonb_build_object(t ->> 'key', task_id);
      t_order := t_order + 1; n := n + 1;
    end loop;
  end loop;

  for ws in select * from jsonb_array_elements(p_plan -> 'workstreams') loop
    for t in select * from jsonb_array_elements(coalesce(ws -> 'tasks', '[]'::jsonb)) loop
      for dep in select jsonb_array_elements_text(coalesce(t -> 'depends_on', '[]'::jsonb)) loop
        if key_map ? dep and key_map ? (t ->> 'key') then
          insert into public.task_dependencies (predecessor_id, successor_id)
            values ((key_map ->> dep)::uuid, (key_map ->> (t ->> 'key'))::uuid) on conflict do nothing;
        end if;
      end loop;
    end loop;
  end loop;

  update public.ai_proposals set status = 'published', plan = p_plan, published_by = (select auth.uid()), published_at = now(), updated_at = now()
    where id = p_proposal;
  update public.projects set status = 'active' where id = prop.project_id and status = 'draft';
  insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
    values (proj.workspace_id, prop.project_id, (select auth.uid()), 'plan_published', jsonb_build_object('proposal_id', p_proposal, 'task_count', n));
  return n;
end;
$$;
revoke execute on function public.publish_proposal(uuid, jsonb) from public, anon;
grant execute on function public.publish_proposal(uuid, jsonb) to authenticated;
