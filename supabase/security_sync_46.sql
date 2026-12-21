-- VitaControl 4.6.0: only the existing owner-scoped SELECT, INSERT and UPDATE are needed.
revoke delete, truncate, references, trigger on table public.finance_state from public, anon, authenticated;
revoke select, insert, update on table public.finance_state from public, anon;

-- A small, authenticated revision check. No parameters, no payload, no elevated role.
create function public.vc_sync_status_46()
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select case when vc_security.session_allowed() then
    jsonb_build_object('active',true, 'owner',auth.uid(), 'revision',
      (select revision from public.finance_state where user_id = (select auth.uid())))
    else jsonb_build_object('active',false) end
$$;
revoke all on function public.vc_sync_status_46() from public, anon;
grant execute on function public.vc_sync_status_46() to authenticated;
notify pgrst, 'reload schema';
