-- Merrivil MVP schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.chat_queue (
  session_id uuid primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null,
  user_b uuid not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (user_a <> user_b)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.chat_matches(id) on delete cascade,
  sender_id uuid not null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null,
  reporter_id uuid not null,
  reported_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.chat_queue enable row level security;
alter table public.chat_matches enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reports enable row level security;

-- No direct client access to tables. Clients use the restricted RPC functions below.
revoke all on public.chat_queue, public.chat_matches, public.chat_messages, public.chat_reports from anon, authenticated;

create or replace function public.find_partner(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_partner uuid; v_match uuid;
begin
  if p_session_id is null then raise exception 'Invalid session'; end if;
  perform pg_advisory_xact_lock(hashtext('merrivil_queue'));
  delete from chat_queue where created_at < now() - interval '15 minutes';
  select session_id into v_partner from chat_queue
    where session_id <> p_session_id order by created_at for update skip locked limit 1;
  if v_partner is null then
    insert into chat_queue(session_id) values(p_session_id)
      on conflict(session_id) do update set created_at = now();
    return jsonb_build_object('match_id', null);
  end if;
  delete from chat_queue where session_id in (p_session_id, v_partner);
  insert into chat_matches(user_a,user_b) values(v_partner,p_session_id) returning id into v_match;
  return jsonb_build_object('match_id',v_match);
end $$;

create or replace function public.get_my_match(p_session_id uuid)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('match_id',id) from chat_matches
  where active and (user_a=p_session_id or user_b=p_session_id)
  order by created_at desc limit 1
$$;

create or replace function public.send_chat_message(p_session_id uuid,p_match_id uuid,p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(trim(p_body)) < 1 or length(p_body) > 1000 then raise exception 'Invalid message'; end if;
  if not exists(select 1 from chat_matches where id=p_match_id and active and p_session_id in (user_a,user_b)) then
    raise exception 'Chat is not active';
  end if;
  insert into chat_messages(match_id,sender_id,body) values(p_match_id,p_session_id,trim(p_body));
end $$;

create or replace function public.leave_chat(p_session_id uuid,p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update chat_matches set active=false where id=p_match_id and p_session_id in (user_a,user_b);
  delete from chat_queue where session_id=p_session_id;
end $$;

create or replace function public.report_chat_user(p_session_id uuid,p_match_id uuid,p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_other uuid;
begin
  select case when user_a=p_session_id then user_b else user_a end into v_other
  from chat_matches where id=p_match_id and active and p_session_id in (user_a,user_b);
  if v_other is null then raise exception 'Chat is not active'; end if;
  insert into chat_reports(match_id,reporter_id,reported_id,reason)
  values(p_match_id,p_session_id,v_other,left(trim(p_reason),500));
  update chat_matches set active=false where id=p_match_id;
end $$;

revoke all on function public.find_partner(uuid), public.get_my_match(uuid),
  public.send_chat_message(uuid,uuid,text), public.leave_chat(uuid,uuid),
  public.report_chat_user(uuid,uuid,text) from public;
grant execute on function public.find_partner(uuid), public.get_my_match(uuid),
  public.send_chat_message(uuid,uuid,text), public.leave_chat(uuid,uuid),
  public.report_chat_user(uuid,uuid,text) to anon, authenticated;

-- Enable Realtime for messages in Supabase Dashboard > Database > Publications.
