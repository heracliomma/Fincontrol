create schema vc_mail;
revoke all on schema vc_mail from public,anon,authenticated;
create extension if not exists pg_cron;
create extension http with schema extensions;
-- Supabase installs http in extensions. Only the private scheduler needs access.
do $$
declare f record;
begin
 for f in select p.oid::regprocedure as signature from pg_proc p
 join pg_depend d on d.objid=p.oid and d.classid='pg_proc'::regclass and d.deptype='e'
 join pg_extension x on x.oid=d.refobjid and x.extname='http'
 loop execute format('revoke execute on function %s from public,anon,authenticated',f.signature); end loop;
end $$;

create table vc_mail.preferences(
 owner uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default true,
 minutes integer not null default 30 check(minutes between 1 and 525600),
 zone text not null default 'America/Recife'
);
create table vc_mail.attempts(
 owner uuid references auth.users(id) on delete cascade,
 token text not null, tried timestamptz not null default now(), status integer not null, tries integer not null default 1,
 primary key(owner,token)
);
alter table vc_mail.preferences enable row level security;
alter table vc_mail.attempts enable row level security;
-- Enable only the existing personal account. Later accounts must opt in.
insert into vc_mail.preferences(owner)
 select u.id from auth.users u join public.finance_state f on u.id=f.user_id
 where u.email_confirmed_at is not null and (select count(*) from public.finance_state)=1;

create function public.vc_mail_settings_48(p_enabled boolean default null,p_minutes integer default null,p_zone text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if uid is null or vc_security.session_allowed() is not true then raise exception 'Sessão inválida';end if;
 if p_enabled is not null then
  if p_minutes is null or p_minutes not between 1 and 525600 or not exists(select from pg_timezone_names where name=p_zone) then raise exception 'Configuração inválida';end if;
  insert into vc_mail.preferences values(uid,p_enabled,p_minutes,p_zone)
  on conflict(owner) do update set enabled=excluded.enabled,minutes=excluded.minutes,zone=excluded.zone;
 end if;
 select jsonb_build_object('enabled',coalesce(p.enabled,false),'minutes',coalesce(p.minutes,30),'zone',coalesce(p.zone,'America/Recife'),
 'email',u.email,'confirmed',u.email_confirmed_at is not null,
 'ready',exists(select from vault.secrets where name='vc_resend_key'),
 'status',(select status from vc_mail.attempts where owner=uid order by tried desc limit 1))
 into result from auth.users u left join vc_mail.preferences p on p.owner=u.id where u.id=uid;
 return result;
end $$;
revoke all on function public.vc_mail_settings_48(boolean,integer,text) from public,anon;
grant execute on function public.vc_mail_settings_48(boolean,integer,text) to authenticated;

create function vc_mail.due(events jsonb,zone text,minutes integer,at_time timestamptz)
returns table(event_id text,title text,starts timestamptz,all_day boolean)
language plpgsql stable set search_path='' as $$
declare e jsonb; d text; t text;
begin
 if jsonb_typeof(events) is distinct from 'array' then return;end if;
 for e in select value from jsonb_array_elements(events) loop
  if e->>'reminder88'='true' or coalesce(e->>'id','')='' or coalesce(e->>'title','')='' then continue;end if;
  d:=e->>'date';t:=coalesce(e->>'start','');all_day:=t='';
  if all_day then t:='00:00';end if;
  if d is null or d !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or t !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then continue;end if;
  if d < to_char(at_time at time zone zone,'YYYY-MM-DD') or d > to_char((at_time+make_interval(mins=>minutes)) at time zone zone,'YYYY-MM-DD') then continue;end if;
  begin starts:=(d||' '||t)::timestamp at time zone zone;
  exception when datetime_field_overflow or invalid_datetime_format then continue;end;
  if starts>at_time and starts<=at_time+make_interval(mins=>minutes) then
   event_id:=e->>'id';title:=left(e->>'title',180);return next;
  end if;
 end loop;
end $$;

create function vc_mail.dispatch() returns integer language plpgsql security invoker set search_path='' as $$
declare api_key text; sender text; r record; rc integer; sent integer:=0;
begin
 if not pg_try_advisory_xact_lock(48190731) then return 0;end if;
 select trim(decrypted_secret) into api_key from vault.decrypted_secrets where name='vc_resend_key';
 if coalesce(api_key,'')='' then return 0;end if;
 select trim(decrypted_secret) into sender from vault.decrypted_secrets where name='vc_resend_from';
 sender:=coalesce(nullif(sender,''),'VitaControl <onboarding@resend.dev>');
 delete from vc_mail.attempts where tried<now()-interval '31 days';
 perform set_config('http.curlopt_timeout_ms','4000',true);
 for r in
  select p.owner,u.email,p.zone,e.*,k.token from vc_mail.preferences p
  join auth.users u on u.id=p.owner join public.finance_state f on f.user_id=p.owner
  cross join lateral vc_mail.due(f.payload#>'{life,events}',p.zone,p.minutes,now()) e
  cross join lateral (select md5(jsonb_build_array(p.owner,e.event_id,extract(epoch from e.starts))::text) token) k
  where p.enabled and u.email_confirmed_at is not null and u.email is not null and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<now())
  and not exists(select from vc_mail.attempts a where a.owner=p.owner and a.token=k.token and (a.status between 200 and 299 or a.tries>=5 or a.tried>now()-interval '50 seconds'))
  order by e.starts limit 10
 loop
  if r.starts<=clock_timestamp() then continue;end if;
  if exists(select from vc_mail.attempts a where a.owner=r.owner and a.token=r.token and a.tried=now()) then continue;end if;
  begin
   select status into rc from extensions.http(('POST','https://api.resend.com/emails',
    array[extensions.http_header('Authorization','Bearer '||api_key),extensions.http_header('Idempotency-Key','vc-'||r.token)],
    'application/json',jsonb_build_object('from',sender,'to',jsonb_build_array(r.email),'subject','VitaControl | Lembrete de compromisso',
     'text',r.title||chr(10)||to_char(r.starts at time zone r.zone,'DD/MM/YYYY')||' · '||
      case when r.all_day then 'Dia inteiro' else to_char(r.starts at time zone r.zone,'HH24:MI') end||
      ' ('||r.zone||')'||chr(10)||chr(10)||'Abrir VitaControl: https://heracliomma.github.io/Fincontrol/')::text)::extensions.http_request);
  exception when others then rc:=0;end;
  insert into vc_mail.attempts(owner,token,status) values(r.owner,r.token,coalesce(rc,0))
  on conflict(owner,token) do update set tried=now(),status=excluded.status,tries=vc_mail.attempts.tries+1;
  if rc between 200 and 299 then sent:=sent+1;end if;
  perform pg_sleep(0.55);
 end loop;
 return sent;
end $$;
revoke all on all tables in schema vc_mail from public,anon,authenticated;
revoke execute on all functions in schema vc_mail from public,anon,authenticated;
select cron.schedule('vitacontrol-calendar-mail','* * * * *','select vc_mail.dispatch()');
notify pgrst,'reload schema';
