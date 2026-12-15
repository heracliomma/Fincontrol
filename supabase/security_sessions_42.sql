create schema if not exists vc_security;
revoke all on schema vc_security from public, anon, authenticated;
grant usage on schema vc_security to authenticated;
create or replace function vc_security.session_allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null
 and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
 and (coalesce(auth.jwt()->>'aal','')='aal2' or not exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified'))
$$;
revoke all on function vc_security.session_allowed() from public, anon, authenticated;
grant execute on function vc_security.session_allowed() to authenticated;
create policy vc_security_live_session on public.finance_state as restrictive for all to authenticated using ((select vc_security.session_allowed())) with check ((select vc_security.session_allowed()));
create or replace function vc_security.list_sessions() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when not vc_security.session_allowed() then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('agent',left(coalesce(s.user_agent,'Desconhecido'),250),'created_at',s.created_at,'updated_at',s.updated_at,'current',s.id::text=auth.jwt()->>'session_id') order by s.updated_at desc nulls last) from auth.sessions s where s.user_id=auth.uid() and (s.not_after is null or s.not_after>now())),'[]'::jsonb) end
$$;
revoke all on function vc_security.list_sessions() from public, anon, authenticated;
grant execute on function vc_security.list_sessions() to authenticated;
create or replace function public.vc_security_sessions() returns jsonb language sql stable security invoker set search_path='' as $$select vc_security.list_sessions()$$;
revoke all on function public.vc_security_sessions() from public, anon, authenticated;
grant execute on function public.vc_security_sessions() to authenticated;
