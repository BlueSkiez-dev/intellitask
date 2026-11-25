-- Project membership changes are audited (PRD PR-02) and a project always keeps at least one lead.

create or replace function public.project_member_events()
returns trigger language plpgsql security definer set search_path = '' as $$
declare ws uuid; pid uuid := coalesce(new.project_id, old.project_id);
begin
  select workspace_id into ws from public.projects where id = pid;
  if ws is null then return coalesce(new, old); end if; -- project is being deleted
  if tg_op = 'INSERT' then
    insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
      values (ws, pid, (select auth.uid()), 'member_added', jsonb_build_object('user_id', new.user_id, 'role', new.role));
  elsif tg_op = 'UPDATE' and new.role is distinct from old.role then
    insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
      values (ws, pid, (select auth.uid()), 'member_role_changed', jsonb_build_object('user_id', new.user_id, 'from', old.role, 'to', new.role));
  elsif tg_op = 'DELETE' then
    insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
      values (ws, pid, (select auth.uid()), 'member_removed', jsonb_build_object('user_id', old.user_id, 'role', old.role));
  end if;
  return coalesce(new, old);
end;
$$;

create or replace function public.keep_a_project_lead()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'lead' and (tg_op = 'DELETE' or new.role <> 'lead')
     and exists (select 1 from public.projects p where p.id = old.project_id)
     and not exists (select 1 from public.project_members m where m.project_id = old.project_id and m.role = 'lead' and m.user_id <> old.user_id) then
    raise exception 'last_lead';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger project_members_keep_lead before update or delete on public.project_members for each row execute function public.keep_a_project_lead();
create trigger project_members_events after insert or update or delete on public.project_members for each row execute function public.project_member_events();

revoke execute on function public.project_member_events(), public.keep_a_project_lead() from public, anon, authenticated;
