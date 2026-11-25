-- Change proposals (PRD SRC-05, REV-04): new sources for a live project produce a reviewable change set.
-- Nothing changes until an authorised person applies the accepted items.

alter table public.ai_proposals add column kind text not null default 'plan' check (kind in ('plan', 'changes'));

create or replace function public.apply_change_proposal(p_proposal uuid, p_items jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  prop public.ai_proposals; proj public.projects;
  it jsonb; ws_id uuid; owner uuid; n int := 0; t_id uuid;
  due date; next_order int;
begin
  select * into prop from public.ai_proposals where id = p_proposal for update;
  if prop.id is null then raise exception 'not_found'; end if;
  if not public.can_edit_project(prop.project_id) then raise exception 'not_allowed'; end if;
  if prop.kind <> 'changes' or prop.status <> 'draft' then raise exception 'not_draft'; end if;
  select * into proj from public.projects where id = prop.project_id;

  for it in select * from jsonb_array_elements(p_items) loop
    owner := nullif(it #>> '{proposed,owner_member_id}', '')::uuid;
    if owner is not null and not exists (select 1 from public.workspace_members wm where wm.workspace_id = proj.workspace_id and wm.user_id = owner) then
      owner := null;
    end if;
    if owner is not null then
      insert into public.project_members (project_id, user_id, role) values (prop.project_id, owner, 'member') on conflict do nothing;
    end if;
    due := case when (it #>> '{proposed,due_date}') ~ '^\d{4}-\d{2}-\d{2}$' then (it #>> '{proposed,due_date}')::date else null end;

    if it ->> 'kind' in ('new_task', 'possible_duplicate') then
      select id into ws_id from public.workstreams where project_id = prop.project_id and lower(name) = lower(coalesce(it ->> 'workstream', 'New work')) limit 1;
      if ws_id is null then
        insert into public.workstreams (project_id, name, sort_order)
          values (prop.project_id, coalesce(nullif(it ->> 'workstream', ''), 'New work'),
                  coalesce((select max(sort_order) + 1 from public.workstreams where project_id = prop.project_id), 0))
          returning id into ws_id;
      end if;
      select coalesce(max(sort_order) + 1, 0) into next_order from public.tasks where workstream_id = ws_id;
      insert into public.tasks (project_id, workstream_id, title, description, owner_id, due_date, sort_order, origin,
                                source_id, source_locator, source_quote, proposal_id, created_by)
        values (prop.project_id, ws_id, coalesce(nullif(it #>> '{proposed,title}', ''), 'Untitled task'), nullif(it #>> '{proposed,description}', ''),
                owner, due, next_order, 'ai_inferred',
                nullif(it #>> '{evidence,source_id}', '')::uuid, nullif(it #>> '{evidence,locator}', ''), nullif(it #>> '{evidence,quote}', ''),
                prop.id, (select auth.uid()));
      n := n + 1;
    elsif it ->> 'kind' in ('update_task', 'conflict') then
      t_id := nullif(it ->> 'task_id', '')::uuid;
      update public.tasks set
        title = coalesce(nullif(it #>> '{proposed,title}', ''), title),
        description = coalesce(nullif(it #>> '{proposed,description}', ''), description),
        due_date = coalesce(due, due_date),
        owner_id = coalesce(owner, owner_id)
      where id = t_id and project_id = prop.project_id;
      if found then n := n + 1; end if;
    end if;
  end loop;

  update public.ai_proposals set status = 'published', plan = jsonb_set(coalesce(plan, '{}'), '{applied_items}', p_items),
         published_by = (select auth.uid()), published_at = now(), updated_at = now()
   where id = p_proposal;
  insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
    values (proj.workspace_id, prop.project_id, (select auth.uid()), 'changes_applied', jsonb_build_object('proposal_id', p_proposal, 'applied', n));
  return n;
end;
$$;

revoke execute on function public.apply_change_proposal(uuid, jsonb) from public, anon;
grant execute on function public.apply_change_proposal(uuid, jsonb) to authenticated;
