-- Intellitask core schema (slice 1: source-to-plan loop)
-- Mirrors PRD section 9.1. Access is enforced with row-level security (PRD 4.4, 10.1).

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.workspace_role as enum ('owner', 'admin', 'member', 'guest');
create type public.project_role as enum ('lead', 'member', 'viewer');
create type public.project_status as enum ('draft', 'active', 'paused', 'completed', 'archived');
create type public.source_kind as enum ('file', 'text', 'audio');
create type public.source_status as enum ('queued', 'processing', 'ready', 'partial', 'failed');
create type public.task_status as enum ('ready', 'in_motion', 'waiting', 'blocked', 'in_review', 'completed', 'cancelled');
create type public.task_priority as enum ('none', 'low', 'medium', 'high', 'urgent');
create type public.proposal_status as enum ('generating', 'draft', 'published', 'discarded', 'failed');

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_color text not null default 'clay',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Workspaces ----------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.workspace_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- ---------- Projects ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  summary text,
  objective text,
  status public.project_status not null default 'draft',
  target_date date,
  color text not null default 'clay',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.project_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

-- ---------- Sources ----------
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind public.source_kind not null,
  name text not null,
  mime_type text,
  size_bytes bigint,
  storage_path text,
  extracted_text text,
  status public.source_status not null default 'queued',
  error_reason text,
  submitted_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

-- ---------- AI proposals (draft plans and change sets) ----------
create table public.ai_proposals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  source_ids uuid[] not null default '{}',
  context_note text,
  status public.proposal_status not null default 'generating',
  plan jsonb,
  model text,
  error_reason text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_by uuid references auth.users (id),
  published_at timestamptz
);

-- ---------- Workstreams and tasks ----------
create table public.workstreams (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  workstream_id uuid references public.workstreams (id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  description text,
  expected_outcome text,
  owner_id uuid references auth.users (id) on delete set null,
  status public.task_status not null default 'ready',
  priority public.task_priority not null default 'none',
  start_date date,
  due_date date,
  sort_order int not null default 0,
  origin text not null default 'manual' check (origin in ('manual', 'ai_explicit', 'ai_inferred')),
  source_id uuid references public.sources (id) on delete set null,
  source_locator text,
  source_quote text,
  proposal_id uuid references public.ai_proposals (id) on delete set null,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.task_dependencies (
  predecessor_id uuid not null references public.tasks (id) on delete cascade,
  successor_id uuid not null references public.tasks (id) on delete cascade,
  reason text,
  primary key (predecessor_id, successor_id),
  check (predecessor_id <> successor_id)
);

-- ---------- Activity (append-only) ----------
create table public.activity_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  actor_id uuid references auth.users (id),
  actor_kind text not null default 'user' check (actor_kind in ('user', 'system', 'ai')),
  event_type text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index on public.projects (workspace_id);
create index on public.sources (project_id);
create index on public.ai_proposals (project_id);
create index on public.workstreams (project_id);
create index on public.tasks (project_id);
create index on public.tasks (owner_id);
create index on public.tasks (workstream_id);
create index on public.task_dependencies (successor_id);
create index on public.activity_events (project_id, created_at desc);

-- ---------- Access helpers (security definer so RLS policies don't recurse) ----------
create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid()));
$$;

create or replace function public.is_workspace_admin(ws uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin'));
$$;

create or replace function public.is_project_member(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_members m where m.project_id = p and m.user_id = (select auth.uid()));
$$;

create or replace function public.can_edit_project(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_members m where m.project_id = p and m.user_id = (select auth.uid()) and m.role in ('lead', 'member'));
$$;

create or replace function public.is_project_lead(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_members m where m.project_id = p and m.user_id = (select auth.uid()) and m.role = 'lead')
      or exists (select 1 from public.projects pr where pr.id = p and public.is_workspace_admin(pr.workspace_id));
$$;

create or replace function public.shares_workspace(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = (select auth.uid()) and b.user_id = other
  );
$$;

-- ---------- Row-level security ----------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.sources enable row level security;
alter table public.ai_proposals enable row level security;
alter table public.workstreams enable row level security;
alter table public.tasks enable row level security;
alter table public.task_dependencies enable row level security;
alter table public.activity_events enable row level security;

create policy "Read own and co-member profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_workspace(id));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Members read workspace" on public.workspaces for select to authenticated
  using (public.is_workspace_member(id));
create policy "Admins update workspace" on public.workspaces for update to authenticated
  using (public.is_workspace_admin(id)) with check (public.is_workspace_admin(id));

create policy "Members read membership" on public.workspace_members for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy "Admins manage membership" on public.workspace_members for all to authenticated
  using (public.is_workspace_admin(workspace_id)) with check (public.is_workspace_admin(workspace_id));

create policy "Project members read project" on public.projects for select to authenticated
  using (public.is_project_member(id) or public.is_workspace_admin(workspace_id));
create policy "Leads update project" on public.projects for update to authenticated
  using (public.is_project_lead(id)) with check (public.is_project_lead(id));

create policy "Project members read membership" on public.project_members for select to authenticated
  using (public.is_project_member(project_id) or public.is_project_lead(project_id));
create policy "Leads manage project membership" on public.project_members for all to authenticated
  using (public.is_project_lead(project_id)) with check (public.is_project_lead(project_id));

create policy "Project members read sources" on public.sources for select to authenticated
  using (public.is_project_member(project_id));
create policy "Editors add sources" on public.sources for insert to authenticated
  with check (public.can_edit_project(project_id) and submitted_by = (select auth.uid()));
create policy "Editors update sources" on public.sources for update to authenticated
  using (public.can_edit_project(project_id)) with check (public.can_edit_project(project_id));

create policy "Project members read proposals" on public.ai_proposals for select to authenticated
  using (public.is_project_member(project_id));
create policy "Editors create proposals" on public.ai_proposals for insert to authenticated
  with check (public.can_edit_project(project_id) and created_by = (select auth.uid()));
create policy "Editors update draft proposals" on public.ai_proposals for update to authenticated
  using (public.can_edit_project(project_id) and status in ('generating', 'draft', 'failed'))
  with check (public.can_edit_project(project_id) and status <> 'published');

create policy "Project members read workstreams" on public.workstreams for select to authenticated
  using (public.is_project_member(project_id));
create policy "Leads manage workstreams" on public.workstreams for all to authenticated
  using (public.is_project_lead(project_id)) with check (public.is_project_lead(project_id));

create policy "Project members read tasks" on public.tasks for select to authenticated
  using (public.is_project_member(project_id));
create policy "Editors create tasks" on public.tasks for insert to authenticated
  with check (public.can_edit_project(project_id) and created_by = (select auth.uid()));
create policy "Editors update tasks" on public.tasks for update to authenticated
  using (public.can_edit_project(project_id)) with check (public.can_edit_project(project_id));

create policy "Project members read dependencies" on public.task_dependencies for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = successor_id and public.is_project_member(t.project_id)));
create policy "Editors manage dependencies" on public.task_dependencies for all to authenticated
  using (exists (select 1 from public.tasks t where t.id = successor_id and public.can_edit_project(t.project_id)))
  with check (exists (select 1 from public.tasks t where t.id = successor_id and public.can_edit_project(t.project_id)));

create policy "Members read activity" on public.activity_events for select to authenticated
  using (case when project_id is null then public.is_workspace_member(workspace_id) else public.is_project_member(project_id) end);
-- Activity is written only by security-definer functions (append-only, PRD COL-04).

-- ---------- RPCs ----------
create or replace function public.create_workspace(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare ws uuid;
begin
  if (select auth.uid()) is null then raise exception 'Not signed in'; end if;
  insert into public.workspaces (name, owner_id) values (trim(p_name), (select auth.uid())) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, (select auth.uid()), 'owner');
  insert into public.activity_events (workspace_id, actor_id, event_type, payload)
    values (ws, (select auth.uid()), 'workspace_created', jsonb_build_object('name', trim(p_name)));
  return ws;
end;
$$;

create or replace function public.create_project(p_workspace uuid, p_name text, p_summary text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare pid uuid; colors text[] := array['clay','sage','slate','plum','ochre','teal'];
begin
  if not public.is_workspace_member(p_workspace) then raise exception 'Not a member of this workspace'; end if;
  insert into public.projects (workspace_id, name, summary, created_by, color)
    values (p_workspace, trim(p_name), nullif(trim(coalesce(p_summary, '')), ''), (select auth.uid()),
            colors[1 + floor(random() * 6)::int])
    returning id into pid;
  insert into public.project_members (project_id, user_id, role) values (pid, (select auth.uid()), 'lead');
  insert into public.activity_events (workspace_id, project_id, actor_id, event_type, payload)
    values (p_workspace, pid, (select auth.uid()), 'project_created', jsonb_build_object('name', trim(p_name)));
  return pid;
end;
$$;

-- Publishes a reviewed draft plan atomically (PRD REV-03). Idempotent: a proposal can only be published once.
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
      insert into public.tasks (project_id, workstream_id, title, description, expected_outcome, owner_id, due_date,
                                sort_order, origin, source_id, source_locator, source_quote, proposal_id, created_by)
        values (prop.project_id, ws_id, t ->> 'title', nullif(t ->> 'description', ''), nullif(t ->> 'expected_outcome', ''), owner,
                nullif(t #>> '{due,date}', '')::date, t_order,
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

revoke execute on function public.create_workspace(text) from anon;
revoke execute on function public.create_project(uuid, text, text) from anon;
revoke execute on function public.publish_proposal(uuid, jsonb) from anon;

-- ---------- Storage: private bucket, path = <project_id>/<file> ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('sources', 'sources', false, 52428800)
on conflict (id) do nothing;

create policy "Project members read source files" on storage.objects for select to authenticated
  using (bucket_id = 'sources' and public.is_project_member(((storage.foldername(name))[1])::uuid));
create policy "Editors upload source files" on storage.objects for insert to authenticated
  with check (bucket_id = 'sources' and public.can_edit_project(((storage.foldername(name))[1])::uuid));
