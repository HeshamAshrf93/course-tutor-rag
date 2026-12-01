-- Anti-sharing / anti-trial-farming rules (decided by Hesham, 26 Nov 2026):
--  * each account can use at most 2 devices (e.g. laptop + phone), only one of them at a time (0004);
--  * each device belongs to one account only;
--  * at most 3 new accounts start from the same IP address per 24 hours (IPs in Egypt are shared, so no hard IP lock).
-- The device id is generated and kept in the browser; it is a deterrent, not proof. Every rule runs on the server.

create table public.user_devices (
  device_id text primary key check (char_length(device_id) between 16 and 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_agent text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index on public.user_devices (user_id);

create table public.account_origins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ip text,
  blocked_reason text,            -- 'ip_limit' when this account was the 4th+ from one IP in a day
  created_at timestamptz not null default now()
);
create index on public.account_origins (ip, created_at);

alter table public.user_devices enable row level security;
alter table public.account_origins enable row level security;
create policy "own devices read" on public.user_devices for select using (user_id = auth.uid());
grant select on public.user_devices to authenticated;
grant all on public.user_devices, public.account_origins to service_role;

create or replace function public.request_ip() returns text
language sql stable set search_path = public as $$
  select nullif(trim(split_part(coalesce(
    current_setting('request.headers', true)::json ->> 'cf-connecting-ip',
    current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), '')
$$;

-- No claimed session = not active (the app always claims first). Replaces the 0004 version.
create or replace function public.is_active_session() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select a.session_id = public.current_session_id() from public.active_sessions a where a.user_id = auth.uid()),
    false)
  and not exists (select 1 from public.account_origins o where o.user_id = auth.uid() and o.blocked_reason is not null)
$$;

-- Returns: 'ok' | 'other_device_active' | 'device_taken' | 'device_limit' | 'ip_limit' | 'no_session'
create or replace function public.claim_device_session(p_device_id text, p_user_agent text, p_force boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := public.current_session_id();
  v_owner uuid;
  v_count int;
  v_ip text := public.request_ip();
  v_paid boolean;
begin
  if v_uid is null or v_sid is null then return 'no_session'; end if;
  if p_device_id is null or char_length(p_device_id) not between 16 and 64 then return 'device_taken'; end if;

  -- First time we see this account: remember where it started, apply the per-IP daily limit.
  if not exists (select 1 from public.account_origins where user_id = v_uid) then
    insert into public.account_origins (user_id, ip, blocked_reason)
    values (v_uid, v_ip,
      case when v_ip is not null and (select count(*) from public.account_origins
             where ip = v_ip and created_at > now() - interval '1 day') >= 3
           then 'ip_limit' end);
  end if;
  select exists (select 1 from public.subjects where user_id = v_uid and paid_until > now()) into v_paid;
  if not v_paid and exists (select 1 from public.account_origins where user_id = v_uid and blocked_reason = 'ip_limit') then
    return 'ip_limit';
  end if;

  -- One account per device.
  select user_id into v_owner from public.user_devices where device_id = p_device_id;
  if v_owner is not null and v_owner <> v_uid then return 'device_taken'; end if;

  -- Up to 2 devices per account.
  if v_owner is null then
    select count(*) into v_count from public.user_devices where user_id = v_uid;
    if v_count >= 2 then return 'device_limit'; end if;
    insert into public.user_devices (device_id, user_id, user_agent) values (p_device_id, v_uid, left(p_user_agent, 200));
  else
    update public.user_devices set last_seen = now() where device_id = p_device_id;
  end if;

  -- One device at a time (takes over on sign-in; on app open only if nobody holds the account).
  if p_force then
    insert into public.active_sessions (user_id, session_id, user_agent)
    values (v_uid, v_sid, left(p_user_agent, 200))
    on conflict (user_id) do update
      set takeovers = public.active_sessions.takeovers + (public.active_sessions.session_id <> excluded.session_id)::int,
          session_id = excluded.session_id, user_agent = excluded.user_agent, updated_at = now();
  else
    insert into public.active_sessions (user_id, session_id, user_agent)
    values (v_uid, v_sid, left(p_user_agent, 200))
    on conflict (user_id) do nothing;
  end if;
  return case when public.is_active_session() then 'ok' else 'other_device_active' end;
end $$;

revoke all on function public.claim_device_session(text, text, boolean) from public, anon;
grant execute on function public.claim_device_session(text, text, boolean) to authenticated;
-- The old claim (0004) skipped the device rules, so close it.
revoke all on function public.claim_session(text, boolean) from public, anon, authenticated;

-- Profiles also follow the session rule (so a blocked device sees nothing personal).
drop policy "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using (id = auth.uid() and (select public.is_active_session()));
