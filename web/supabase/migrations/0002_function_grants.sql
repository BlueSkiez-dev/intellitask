-- Functions get EXECUTE for PUBLIC by default. Lock them down:
-- signed-out users can call nothing; signed-in users can call the RPCs and the
-- boolean access helpers that RLS policies depend on; the trigger function is never callable.
revoke execute on function
  public.handle_new_user(),
  public.is_workspace_member(uuid),
  public.is_workspace_admin(uuid),
  public.is_project_member(uuid),
  public.can_edit_project(uuid),
  public.is_project_lead(uuid),
  public.shares_workspace(uuid),
  public.create_workspace(text),
  public.create_project(uuid, text, text),
  public.publish_proposal(uuid, jsonb)
from public, anon;

revoke execute on function public.handle_new_user() from authenticated;

grant execute on function
  public.is_workspace_member(uuid),
  public.is_workspace_admin(uuid),
  public.is_project_member(uuid),
  public.can_edit_project(uuid),
  public.is_project_lead(uuid),
  public.shares_workspace(uuid),
  public.create_workspace(text),
  public.create_project(uuid, text, text),
  public.publish_proposal(uuid, jsonb)
to authenticated;
