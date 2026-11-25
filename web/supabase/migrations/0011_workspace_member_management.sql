-- Workspace roles and removal (PRD WS-03).
-- Rules:
--   * Owners can change anyone's role (owner, admin, member) and remove anyone.
--   * Admins can change and remove members and admins, but can't touch owners or make anyone an owner.
--   * Anyone can leave a workspace themselves.
--   * A workspace always keeps at least one owner: the last owner can't be demoted, removed or leave.
--   * Removal takes effect immediately (row-level security checks membership on every request):
--     the person leaves every project in the workspace, their open tasks become unassigned (completed work keeps
--     its history), and if they were a project's only lead, the person removing them becomes lead.
--   * Every change is written to the activity history.
-- All writes now go through these functions; direct table writes by admins are no longer allowed.

drop policy if exists "Admins manage membership" on public.workspace_members;

create or replace function public.set_workspace_role(p_workspace uuid, p_user uuid, p_role public.workspace_role)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); my_role public.workspace_role; their_role public.workspace_role;
begin
  select role into my_role from public.workspace_members where workspace_id = p_workspace and user_id = me;
  select role into their_role from public.workspace_members where workspace_id = p_workspace and user_id = p_user;
  if my_role is null or my_role not in ('owner', 'admin') then raise exception 'not_allowed'; end if;
  if their_role is null then raise exception 'not_member'; end if;
  if p_role = 'guest' then raise exception 'not_allowed'; end if;
  if my_role = 'admin' and (their_role = 'owner' or p_role = 'owner') then raise exception 'owner_only'; end if;
  if their_role = p_role then return; end if;
  if their_role = 'owner' and not exists (
       select 1 from public.workspace_members where workspace_id = p_workspace and role = 'owner' and user_id <> p_user) then
    raise exception 'last_owner';
  end if;
  update public.workspace_members set role = p_role where workspace_id = p_workspace and user_id = p_user;
  insert into public.activity_events (workspace_id, actor_id, event_type, payload)
    values (p_workspace, me, 'workspace_role_changed', jsonb_build_object('user_id', p_user, 'from', their_role, 'to', p_role));
end;
$$;

create or replace function public.remove_workspace_member(p_workspace uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); my_role public.workspace_role; their_role public.workspace_role; pid uuid; freed int;
begin
  select role into my_role from public.workspace_members where workspace_id = p_workspace and user_id = me;
  select role into their_role from public.workspace_members where workspace_id = p_workspace and user_id = p_user;
  if their_role is null then raise exception 'not_member'; end if;
  if p_user <> me then
    if my_role is null or my_role not in ('owner', 'admin') then raise exception 'not_allowed'; end if;
    if my_role = 'admin' and their_role = 'owner' then raise exception 'owner_only'; end if;
  end if;
  if their_role = 'owner' and not exists (
       select 1 from public.workspace_members where workspace_id = p_workspace and role = 'owner' and user_id <> p_user) then
    raise exception 'last_owner';
  end if;

  -- Projects where they are the only lead get a new lead first: the person removing them (or, when someone
  -- leaves, the longest-standing owner), so no project is left without a lead.
  for pid in
    select pm.project_id from public.project_members pm join public.projects p on p.id = pm.project_id
    where p.workspace_id = p_workspace and pm.user_id = p_user and pm.role = 'lead'
      and not exists (select 1 from public.project_members o where o.project_id = pm.project_id and o.role = 'lead' and o.user_id <> p_user)
  loop
    insert into public.project_members (project_id, user_id, role)
      values (pid, case when p_user <> me then me else
                (select user_id from public.workspace_members where workspace_id = p_workspace and role = 'owner' and user_id <> p_user order by created_at limit 1) end,
              'lead')
      on conflict (project_id, user_id) do update set role = 'lead';
  end loop;

  update public.tasks t set owner_id = null
    from public.projects p
    where p.id = t.project_id and p.workspace_id = p_workspace and t.owner_id = p_user and t.status not in ('completed', 'cancelled');
  get diagnostics freed = row_count;

  delete from public.project_members pm using public.projects p
    where p.id = pm.project_id and p.workspace_id = p_workspace and pm.user_id = p_user;
  delete from public.workspace_members where workspace_id = p_workspace and user_id = p_user;

  insert into public.activity_events (workspace_id, actor_id, event_type, payload)
    values (p_workspace, me, case when p_user = me then 'workspace_member_left' else 'workspace_member_removed' end,
            jsonb_build_object('user_id', p_user, 'role', their_role, 'unassigned_tasks', freed));
end;
$$;

revoke execute on function public.set_workspace_role(uuid, uuid, public.workspace_role), public.remove_workspace_member(uuid, uuid) from public, anon;
grant execute on function public.set_workspace_role(uuid, uuid, public.workspace_role), public.remove_workspace_member(uuid, uuid) to authenticated;
