-- 1) Admins (the owner) are not bound by the one-device / two-devices rules: they open the dashboard anywhere.
-- 2) Percent discounts (Hesham, 7 Dec 2026): a standing "X% off every subject" for people he chooses.
--    Unlike a fixed discount it is never used up; it applies to every payment until revoked.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.is_active_session() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    coalesce((select a.session_id = public.current_session_id() from public.active_sessions a where a.user_id = auth.uid()), false)
    and not exists (select 1 from public.account_origins o where o.user_id = auth.uid() and o.blocked_reason is not null))
$$;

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
  -- The owner: any device, any number of devices, at the same time.
  if public.is_admin() then return 'ok'; end if;
  if p_device_id is null or char_length(p_device_id) not between 16 and 64 then return 'device_taken'; end if;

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

  select user_id into v_owner from public.user_devices where device_id = p_device_id;
  if v_owner is not null and v_owner <> v_uid then return 'device_taken'; end if;

  if v_owner is null then
    select count(*) into v_count from public.user_devices where user_id = v_uid;
    if v_count >= 2 then return 'device_limit'; end if;
    insert into public.user_devices (device_id, user_id, user_agent) values (p_device_id, v_uid, left(p_user_agent, 200));
  else
    update public.user_devices set last_seen = now() where device_id = p_device_id;
  end if;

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

alter table public.discounts drop constraint if exists discounts_kind_check;
alter table public.discounts add constraint discounts_kind_check check (kind in ('personal', 'share', 'percent'));
alter table public.discounts drop constraint if exists discounts_percent_range;
alter table public.discounts add constraint discounts_percent_range check (kind <> 'percent' or amount between 1 and 100);
