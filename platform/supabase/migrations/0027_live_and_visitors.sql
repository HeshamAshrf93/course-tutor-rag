-- 0027: who is on the platform right now, who opened it today, and how many people visited the site.
-- Signed-in students ping touch_presence() about once a minute while the tab is visible.
-- Every visitor (signed in or not) is counted once a day by log_visit() with a random id kept in their browser; no IP,
-- no name, no cookies. The admin reads it all through admin_live().

create table if not exists public.user_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen timestamptz not null default now()
);
create table if not exists public.daily_active (
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (day, user_id)
);
create table if not exists public.site_visits (
  day date not null,
  visitor uuid not null,
  signed_in boolean not null default false,
  primary key (day, visitor)
);
alter table public.user_presence enable row level security;
alter table public.daily_active enable row level security;
alter table public.site_visits enable row level security;   -- no policies: only the functions below touch these tables

create or replace function public.touch_presence() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  insert into public.user_presence (user_id, last_seen) values (uid, now())
    on conflict (user_id) do update set last_seen = now();
  insert into public.daily_active (day, user_id) values ((now() at time zone 'Africa/Cairo')::date, uid)
    on conflict do nothing;
end $$;
revoke all on function public.touch_presence() from public, anon;
grant execute on function public.touch_presence() to authenticated;

create or replace function public.log_visit(p_visitor uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_visitor is null then return; end if;
  insert into public.site_visits (day, visitor, signed_in)
    values ((now() at time zone 'Africa/Cairo')::date, p_visitor, auth.uid() is not null)
    on conflict (day, visitor) do update set signed_in = public.site_visits.signed_in or excluded.signed_in;
end $$;
revoke all on function public.log_visit(uuid) from public;
grant execute on function public.log_visit(uuid) to anon, authenticated;

create or replace function public.admin_live() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'online_now', (select count(*) from public.user_presence where last_seen > now() - interval '3 minutes'),
    'online', coalesce((select jsonb_agg(jsonb_build_object('name', p.full_name, 'email', u.email, 'university', p.university) order by x.last_seen desc)
                        from (select * from public.user_presence where last_seen > now() - interval '3 minutes' order by last_seen desc limit 30) x
                        join auth.users u on u.id = x.user_id left join public.profiles p on p.id = x.user_id), '[]'::jsonb),
    'active_today', (select count(*) from public.daily_active where day = today),
    'active_7d', (select count(distinct user_id) from public.daily_active where day > today - 7),
    'visitors_today', (select count(*) from public.site_visits where day = today),
    'visitors_7d', (select count(distinct visitor) from public.site_visits where day > today - 7),
    'visitors_30d', (select count(distinct visitor) from public.site_visits where day > today - 30),
    'series', coalesce((select jsonb_agg(jsonb_build_object('day', d::date,
                 'visitors', (select count(*) from public.site_visits v where v.day = d::date),
                 'active', (select count(*) from public.daily_active a where a.day = d::date)) order by d)
               from generate_series(today - 13, today, interval '1 day') d), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_live() from public, anon;
grant execute on function public.admin_live() to authenticated;
