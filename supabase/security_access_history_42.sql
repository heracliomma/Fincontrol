create table vc_security.access_history(
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null,
 started_at timestamptz not null,
 last_seen timestamptz not null default now(),
 agent text not null,
 primary key(user_id,session_id)
);
alter table vc_security.access_history enable row level security;
revoke all on vc_security.access_history from public,anon,authenticated;
create or replace function vc_security.access_history_read() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s record;
begin
 if not vc_security.session_allowed() then raise exception 'Unauthorized' using errcode='42501'; end if;
 select id,created_at,user_agent into s from auth.sessions where user_id=u and id::text=auth.jwt()->>'session_id';
 if not found then raise exception 'Unauthorized' using errcode='42501'; end if;
 insert into vc_security.access_history(user_id,session_id,started_at,last_seen,agent)
 values(u,s.id,coalesce(s.created_at,now()),now(),left(coalesce(s.user_agent,'Desconhecido'),250))
 on conflict(user_id,session_id) do update set last_seen=now(),agent=excluded.agent;
 delete from vc_security.access_history where user_id=u and last_seen<now()-interval '180 days';
 return coalesce((select jsonb_agg(jsonb_build_object('started_at',h.started_at,'last_seen',h.last_seen,'agent',h.agent) order by h.last_seen desc) from (select started_at,last_seen,agent from vc_security.access_history where user_id=u order by last_seen desc limit 100) h),'[]'::jsonb);
end $$;
revoke all on function vc_security.access_history_read() from public,anon,authenticated;
grant execute on function vc_security.access_history_read() to authenticated;
create or replace function public.vc_security_access_history() returns jsonb language sql security invoker set search_path='' as $$select vc_security.access_history_read()$$;
revoke all on function public.vc_security_access_history() from public,anon,authenticated;
grant execute on function public.vc_security_access_history() to authenticated;
