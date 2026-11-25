-- Slice 7: editing and deleting comments (PRD COL-01).
-- Authors may change only the text and mentions of their own comments; edits are timestamped,
-- and people newly mentioned in an edit are notified. Authors may delete their own comments.

create or replace function public.comment_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.tasks; m uuid;
begin
  if new.task_id is distinct from old.task_id or new.project_id is distinct from old.project_id
     or new.author_id is distinct from old.author_id or new.created_at is distinct from old.created_at then
    raise exception 'Only the text of a comment can be edited';
  end if;
  if new.body is distinct from old.body or new.mentions is distinct from old.mentions then
    new.edited_at := now();
  end if;
  -- Mentions may only name people who can see the project.
  new.mentions := array(select distinct u from unnest(new.mentions) u where exists (
    select 1 from public.project_members pm where pm.project_id = new.project_id and pm.user_id = u));
  select * into t from public.tasks where id = new.task_id;
  foreach m in array new.mentions loop
    if not (m = any (old.mentions)) then
      perform public.notify(m, 'mentioned', new.project_id, new.task_id, 'mentioned you on “' || t.title || '”');
    end if;
  end loop;
  return new;
end;
$$;
create trigger comments_guard before update on public.task_comments for each row execute function public.comment_guard();
revoke execute on function public.comment_guard() from public, anon, authenticated;

create policy "Authors delete own comments" on public.task_comments for delete to authenticated
  using (author_id = (select auth.uid()));
