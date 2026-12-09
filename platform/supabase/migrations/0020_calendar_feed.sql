-- 0020: the student's study plan and exams as a calendar feed (Google Calendar / Apple / Outlook subscribe by URL).
-- The feed URL carries a long random token, so it works without signing in; the student can reset it.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.calendar_feeds (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  study_hour int not null default 19 check (study_hour between 6 and 23),   -- Cairo time the day's tasks start
  created_at timestamptz not null default now()
);
alter table public.calendar_feeds enable row level security;   -- no client policies: only the functions below and the server read it

-- Get (or create) my feed. p_reset makes a new link (the old one stops working); p_hour sets the study time.
create or replace function public.my_calendar_feed(p_reset boolean default false, p_hour int default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.calendar_feeds;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'not_allowed'; end if;
  insert into public.calendar_feeds (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  if p_reset then
    update public.calendar_feeds set token = encode(extensions.gen_random_bytes(24), 'hex') where user_id = auth.uid();
  end if;
  if p_hour is not null then
    update public.calendar_feeds set study_hour = greatest(6, least(23, p_hour)) where user_id = auth.uid();
  end if;
  select * into r from public.calendar_feeds where user_id = auth.uid();
  return jsonb_build_object('token', r.token, 'study_hour', r.study_hour);
end $$;
revoke all on function public.my_calendar_feed(boolean, int) from public, anon;
grant execute on function public.my_calendar_feed(boolean, int) to authenticated;

-- this project doesn't grant table rights by default: the calendar function reads feeds with the service role
grant select, insert, update, delete on public.calendar_feeds to service_role;
