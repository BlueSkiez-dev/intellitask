-- Slice 7: email notifications (PRD NTF-02 preferences; optional email channel from the PRD architecture notes).
-- Flow: a notification row is inserted (by the existing triggers) -> if the recipient wants that kind by email,
-- pg_net posts {id, secret} to the app's /api/hooks/notification-email route -> the route calls
-- claim_notification_email(id, secret), which verifies the secret, marks the row emailed and returns what to send
-- -> the app sends it through Resend. The hook secret is generated inside the database and kept in Vault.

create extension if not exists pg_net with schema extensions;

-- Per-person email preferences. In-app notifications are always on; email is opt-out for assignments and
-- mentions (the essentials) and opt-in for status changes and comments.
create table public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_assigned boolean not null default true,
  email_mentioned boolean not null default true,
  email_status boolean not null default false,
  email_comments boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
create policy "Read own notification settings" on public.notification_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "Create own notification settings" on public.notification_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Change own notification settings" on public.notification_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.notifications add column emailed_at timestamptz;

-- Secrets and settings for the hook. The secret is random and never leaves the database except in hook calls.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'notify_hook_secret', 'Shared secret for the notification email hook');
select vault.create_secret('https://intellitask-two.vercel.app', 'app_url', 'Public URL of the Intellitask app');

create or replace function public.wants_email(p_user uuid, p_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_kind
    when 'assigned' then coalesce(s.email_assigned, true)
    when 'mentioned' then coalesce(s.email_mentioned, true)
    when 'status_changed' then coalesce(s.email_status, false)
    when 'commented' then coalesce(s.email_comments, false)
    else false end
  from (select 1) one left join public.notification_settings s on s.user_id = p_user;
$$;

create or replace function public.notification_email_hook()
returns trigger language plpgsql security definer set search_path = '' as $$
declare url text; secret text;
begin
  if not public.wants_email(new.user_id, new.kind) then return new; end if;
  select decrypted_secret into url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'notify_hook_secret';
  if url is null or secret is null then return new; end if;
  perform net.http_post(
    url := url || '/api/hooks/notification-email',
    body := jsonb_build_object('id', new.id, 'secret', secret),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 5000
  );
  return new;
end;
$$;
create trigger notifications_email after insert on public.notifications for each row execute function public.notification_email_hook();

-- Called by the app's hook route. Returns the email to send once (idempotent), or null.
create or replace function public.claim_notification_email(p_id uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n public.notifications; expected text; result jsonb;
begin
  select decrypted_secret into expected from vault.decrypted_secrets where name = 'notify_hook_secret';
  if expected is null or p_secret is null or p_secret <> expected then raise exception 'forbidden'; end if;
  update public.notifications set emailed_at = now()
    where id = p_id and emailed_at is null and public.wants_email(user_id, kind)
    returning * into n;
  if n.id is null then return null; end if;
  select jsonb_build_object(
    'id', n.id,
    'kind', n.kind,
    'to_email', u.email,
    'to_name', coalesce(rp.display_name, ''),
    'actor_name', coalesce(ap.display_name, 'Someone'),
    'summary', n.summary,
    'project_name', p.name,
    'workspace_name', w.name,
    'path', case when n.task_id is not null then '/projects/' || n.project_id || '?task=' || n.task_id
                 when n.project_id is not null then '/projects/' || n.project_id else '/notifications' end
  ) into result
  from auth.users u
  left join public.profiles rp on rp.id = n.user_id
  left join public.profiles ap on ap.id = n.actor_id
  left join public.projects p on p.id = n.project_id
  left join public.workspaces w on w.id = n.workspace_id
  where u.id = n.user_id;
  return result;
end;
$$;

-- If sending fails, the app releases the claim so a retry can send it.
create or replace function public.release_notification_email(p_id uuid, p_secret text)
returns void language plpgsql security definer set search_path = '' as $$
declare expected text;
begin
  select decrypted_secret into expected from vault.decrypted_secrets where name = 'notify_hook_secret';
  if expected is null or p_secret is null or p_secret <> expected then raise exception 'forbidden'; end if;
  update public.notifications set emailed_at = null where id = p_id;
end;
$$;

revoke execute on function public.wants_email(uuid, text), public.notification_email_hook() from public, anon, authenticated;
revoke execute on function public.claim_notification_email(uuid, text), public.release_notification_email(uuid, text) from public;
grant execute on function public.claim_notification_email(uuid, text), public.release_notification_email(uuid, text) to anon, authenticated;
