-- HomeControl 2.0: isolamento de famílias por usuário autenticado.
-- Aplicar no Supabase do VitaControl, após revisar em ambiente de teste.

create schema if not exists vc_household;
revoke all on schema vc_household from public, anon, authenticated;
create table if not exists vc_household.families (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 100),
 invite_code text not null unique check (invite_code ~ '^[0-9]{8}$'),
 revision uuid not null default gen_random_uuid(),
 payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=1000000)
);
create table if not exists vc_household.members (
 family_id uuid not null references vc_household.families(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 100),
 status text not null check (status in ('active','pending')),
 primary key (family_id,user_id),
 unique(user_id)
);
create table if not exists vc_household.attempts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 started_at timestamptz not null default now(),
 count integer not null default 0
);
alter table vc_household.families enable row level security;
alter table vc_household.members enable row level security;
alter table vc_household.attempts enable row level security;
revoke all on all tables in schema vc_household from public, anon, authenticated;
create or replace function vc_household.vc_household_action(p_action text,p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); f vc_household.families%rowtype; m vc_household.members%rowtype;
 target uuid; code text; n text; body jsonb; attempts integer; member_list jsonb;
begin
 if u is null or not vc_security.session_allowed() then raise exception 'Login or second factor required' using errcode='42501'; end if;
 if jsonb_typeof(p_args) is distinct from 'object' then raise exception 'Invalid arguments'; end if;
 -- Serialize operations for each user, including concurrent create/join attempts.
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select * into m from vc_household.members where user_id=u;
 if m.family_id is not null then
   select * into f from vc_household.families where id=m.family_id for update;
   -- Recheck membership after taking the family lock (a concurrent removal may have occurred).
   select * into m from vc_household.members where user_id=u and family_id=f.id;
   if m.family_id is null then f:=null; end if;
 end if;
 if p_action='create' then
   if m.family_id is not null then return jsonb_build_object('error','Já existe uma família ou solicitação.'); end if;
   code:=coalesce(p_args->>'code',''); n:=btrim(coalesce(p_args->>'name',''));
   if code !~ '^[0-9]{8}$' or char_length(n) not between 1 and 100 or char_length(btrim(coalesce(p_args->>'display',''))) not between 1 and 100 then
     return jsonb_build_object('error','Informe nome, nome do morador e código de oito dígitos.');
   end if;
   insert into vc_household.families(owner_id,name,invite_code) values(u,n,code) on conflict(invite_code) do nothing returning * into f;
   if f.id is null then return jsonb_build_object('error','Código indisponível. Escolha outro.'); end if;
   insert into vc_household.members(family_id,user_id,display_name,status) values(f.id,u,btrim(p_args->>'display'),'active') returning * into m;
 elsif p_action='join' then
   if m.family_id is not null then return jsonb_build_object('error','Já existe uma família ou solicitação.'); end if;
   -- Persist failed attempts: return errors, rather than rolling back the counter.
   insert into vc_household.attempts(user_id,started_at,count) values(u,now(),1)
   on conflict(user_id) do update set started_at=case when vc_household.attempts.started_at<now()-interval '15 minutes' then now() else vc_household.attempts.started_at end,
     count=case when vc_household.attempts.started_at<now()-interval '15 minutes' then 1 else vc_household.attempts.count+1 end returning count into attempts;
   if attempts>5 then return jsonb_build_object('error','Limite de tentativas. Tente novamente em 15 minutos.'); end if;
   code:=coalesce(p_args->>'code',''); n:=btrim(coalesce(p_args->>'display',''));
   if code !~ '^[0-9]{8}$' or char_length(n) not between 1 and 100 then return jsonb_build_object('error','Código ou nome inválido.'); end if;
   select * into f from vc_household.families where invite_code=code for update;
   if f.id is null then return jsonb_build_object('error','Código inválido.'); end if;
   if (select count(*) from vc_household.members where family_id=f.id)>=100 then return jsonb_build_object('error','Família sem vagas.'); end if;
   insert into vc_household.members(family_id,user_id,display_name,status) values(f.id,u,n,'pending') returning * into m;
 elsif p_action='leave' then
   if f.id is not null and f.owner_id=u then return jsonb_build_object('error','O administrador deve excluir a família para sair.'); end if;
   delete from vc_household.members where user_id=u;
   return jsonb_build_object('status','none');
 elsif p_action='read' then
   null;
 else
   if f.id is null or m.status is distinct from 'active' then return jsonb_build_object('error','Acesso não autorizado.'); end if;
   if p_action='save' then
     body:=p_args->'payload';
     if jsonb_typeof(body) is distinct from 'object' or octet_length(body::text)>1000000 or exists(select 1 from jsonb_object_keys(body) k where k not in ('residents','chores','shopping','stock','expenses','maintenance','places')) or exists(select 1 from jsonb_each(body) v where jsonb_typeof(v.value)<>'array') then return jsonb_build_object('error','Dados domésticos inválidos.'); end if;
     if f.revision::text is distinct from p_args->>'revision' then return jsonb_build_object('error','A família foi atualizada por outra pessoa. Atualize os dados antes de salvar.'); end if;
     update vc_household.families set payload=body,revision=gen_random_uuid() where id=f.id returning * into f;
   else
     if f.owner_id<>u then return jsonb_build_object('error','Somente o administrador pode fazer isso.'); end if;
     if p_action in ('approve','remove') then
       target:=(p_args->>'user_id')::uuid;
       if target=u then return jsonb_build_object('error','Não é possível remover o administrador.'); end if;
       if p_action='approve' then update vc_household.members set status='active' where family_id=f.id and user_id=target and status='pending';
       else delete from vc_household.members where family_id=f.id and user_id=target; end if;
     elsif p_action='code' then
       code:=coalesce(p_args->>'code','');
       if code !~ '^[0-9]{8}$' then return jsonb_build_object('error','O código deve ter oito dígitos.'); end if;
       begin update vc_household.families set invite_code=code where id=f.id returning * into f;
       exception when unique_violation then return jsonb_build_object('error','Código indisponível. Escolha outro.'); end;
     elsif p_action='delete' then
       delete from vc_household.families where id=f.id;
       return jsonb_build_object('status','none');
     else return jsonb_build_object('error','Operação inválida.'); end if;
   end if;
 end if;
 if f.id is null then return jsonb_build_object('status','none'); end if;
 if m.status<>'active' then return jsonb_build_object('status','pending','name',f.name); end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',user_id,'name',display_name,'status',status,'owner',user_id=f.owner_id) order by display_name),'[]'::jsonb)
 into member_list from vc_household.members where family_id=f.id and (status='active' or f.owner_id=u);
 return jsonb_build_object('status','active','id',f.id,'name',f.name,'owner',f.owner_id=u,'code',case when f.owner_id=u then f.invite_code else null end,'revision',f.revision,'members',member_list,'payload',f.payload);
end $$;
revoke all on function vc_household.vc_household_action(text,jsonb) from public, anon, authenticated;
grant execute on function vc_household.vc_household_action(text,jsonb) to authenticated;

grant usage on schema vc_household to authenticated;
create or replace function public.vc_household_action(p_action text,p_args jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select vc_household.vc_household_action(p_action,p_args) $$;
revoke all on function public.vc_household_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.vc_household_action(text,jsonb) to authenticated;
