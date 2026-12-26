-- 0035 (Hesham, 26 Dec 2026): automatic emails to students. OFF until the admin turns them on in the dashboard.
--   start         signed up 1 to 3 days ago and has not opened a lesson
--   trial_ending  the free week ends within two days and nothing is paid
-- Each email goes to a student once, at most one a day. Never to: opted out, tagged "ممنوع التواصل", unconfirmed email, admins.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.email_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  opted_out_at timestamptz
);
create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('start', 'trial_ending')),
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  unique (user_id, kind)
);
alter table public.email_prefs enable row level security;   -- no policies on both: server and the functions below only
alter table public.email_log enable row level security;
revoke all on public.email_prefs, public.email_log from anon, authenticated;
grant select, insert, update on public.email_prefs, public.email_log to service_role;

-- The daily job proves itself with this random key. It is made here, so it never appears in the repo.
insert into public.app_settings (key, value) values
  ('emails', jsonb_build_object('enabled', false, 'job_key', encode(extensions.gen_random_bytes(24), 'hex')))
on conflict (key) do nothing;

-- Picks who gets an email now and marks them first, so two runs at once can't email the same student twice.
create or replace function public.claim_student_emails(p_limit int default 80)
returns table (log_id bigint, email text, name text, kind text, started boolean, token text)
language plpgsql security definer set search_path = public, auth as $$
#variable_conflict use_column
begin
  if not coalesce((select (value->>'enabled')::boolean from public.app_settings where key = 'emails'), false) then return; end if;
  return query
  with s as (
    select u.id, u.email::text as email, coalesce(p.full_name, '') as name, u.created_at,
           exists (select 1 from public.usage_daily g where g.user_id = u.id and g.lessons > 0) as started   -- same meaning as the dashboard
    from auth.users u
    left join public.profiles p on p.id = u.id
    where u.created_at > now() - interval '7 days' and u.email is not null and u.email_confirmed_at is not null
      and not exists (select 1 from public.admins a where a.user_id = u.id)
      and not exists (select 1 from public.email_prefs x where x.user_id = u.id and x.opted_out_at is not null)
      and not exists (select 1 from public.crm_students c where c.user_id = u.id and 'ممنوع التواصل' = any (c.tags))
      and not exists (select 1 from public.subjects b where b.user_id = u.id and b.paid_until > now())
      and not exists (select 1 from public.email_log l where l.user_id = u.id and l.status <> 'failed' and l.created_at > now() - interval '20 hours')
  ), due as (
    select s.*, case when s.created_at <= now() - interval '5 days' then 'trial_ending'
                     when s.created_at <= now() - interval '1 day' and s.created_at > now() - interval '3 days' and not s.started then 'start' end as k
    from s
  ), marked as (
    insert into public.email_log as l (user_id, kind)
    select d.id, d.k from due d
    where d.k is not null and not exists (select 1 from public.email_log o where o.user_id = d.id and o.kind = d.k and o.status <> 'failed')
    order by d.created_at limit greatest(0, least(p_limit, 90))
    on conflict (user_id, kind) do update set status = 'sending', error = null, created_at = now() where l.status = 'failed'
    returning l.id, l.user_id, l.kind
  ), prefs as (
    insert into public.email_prefs as x (user_id) select m.user_id from marked m
    on conflict (user_id) do update set user_id = excluded.user_id
    returning x.user_id, x.token
  )
  select m.id, d.email, d.name, m.kind, d.started, f.token
  from marked m join due d on d.id = m.user_id join prefs f on f.user_id = m.user_id;
end $$;
revoke all on function public.claim_student_emails(int) from public, anon, authenticated;
grant execute on function public.claim_student_emails(int) to service_role;

-- Unsubscribe from the link in the email, with no login. Says nothing about whether the token exists.
create or replace function public.email_unsubscribe(p_token text) returns void
language sql security definer set search_path = public as $$
  update public.email_prefs set opted_out_at = coalesce(opted_out_at, now()) where token = p_token and p_token ~ '^[0-9a-f]{48}$';
$$;
revoke all on function public.email_unsubscribe(text) from public;
grant execute on function public.email_unsubscribe(text) to anon, authenticated, service_role;

-- Every day at 15:00 UTC (5 pm in Cairo, 6 pm in summer). Nothing is called while emails are off.
select cron.schedule('mo3ed-student-emails', '0 15 * * *', $job$
  select net.http_post(
    url := 'https://ijtxpyvxzcyxpslflrie.supabase.co/functions/v1/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-key', value->>'job_key'),
    body := '{"action":"run"}'::jsonb, timeout_milliseconds := 120000)
  from public.app_settings where key = 'emails' and (value->>'enabled')::boolean
$job$);
