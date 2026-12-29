-- 0038 (Hesham, 29 Dec 2026): one email per package, each in its own time. The second-term email from 0037 joins the list.
--   review_t1_2027 / review_t2_2027  final review, before the exams, to students with no open term or review subject
--   term2_2027                       start of the second term, to everyone, with a new free week for those whose week is over
--   summer_2027                      summer course, to everyone (we can't know who has one)
-- Every campaign starts as a draft. Nothing is sent until the admin schedules it.

alter table public.email_log drop constraint if exists email_log_kind_check;
alter table public.email_log add constraint email_log_kind_check
  check (kind in ('start', 'trial_ending', 'term2_2027', 'review_t1_2027', 'review_t2_2027', 'summer_2027'));

insert into public.app_settings (key, value)
select 'email_campaigns', jsonb_build_array(
  '{"kind": "review_t1_2027", "send_on": "2026-12-30", "status": "draft"}'::jsonb,
  coalesce((select value from public.app_settings where key = 'email_campaign'), '{"kind": "term2_2027", "send_on": "2027-02-08", "status": "draft"}'::jsonb),
  '{"kind": "review_t2_2027", "send_on": "2027-05-15", "status": "draft"}'::jsonb,
  '{"kind": "summer_2027", "send_on": "2027-07-01", "status": "draft"}'::jsonb)
on conflict (key) do nothing;

-- Takes the next students for one campaign. Works only when it is scheduled and its day has come (Cairo).
-- One email per student and campaign; a failed one can be tried again.
create or replace function public.claim_campaign(p_kind text, p_limit int default 80)
returns table (log_id bigint, email text, name text, free_until timestamptz, token text)
language plpgsql security definer set search_path = public, auth as $$
#variable_conflict use_column
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  week_end timestamptz := ((today + 8)::timestamp at time zone 'Africa/Cairo') - interval '1 second';   -- end of the 7th day from today
begin
  if not exists (select 1 from public.app_settings s, jsonb_array_elements(s.value) c
                 where s.key = 'email_campaigns' and c->>'kind' = p_kind and c->>'status' = 'scheduled'
                   and (c->>'send_on')::date <= today) then return; end if;
  return query
  with due as (
    select u.id, u.email::text as email, coalesce(p.full_name, '') as name, u.created_at
    from auth.users u left join public.profiles p on p.id = u.id
    where u.email is not null and u.email_confirmed_at is not null
      and not exists (select 1 from public.admins a where a.user_id = u.id)
      and not exists (select 1 from public.email_prefs x where x.user_id = u.id and x.opted_out_at is not null)
      and not exists (select 1 from public.crm_students c where c.user_id = u.id and 'ممنوع التواصل' = any (c.tags))
      and not exists (select 1 from public.email_log o where o.user_id = u.id and o.kind = p_kind and o.status <> 'failed')
      -- the term package already includes the final review
      and (p_kind not like 'review%' or not exists (select 1 from public.subjects s
             where s.user_id = u.id and s.paid_until > now() and coalesce(s.access_plan, 'term') in ('term', 'review')))
    order by u.created_at desc limit greatest(0, least(p_limit, 90))
  ), marked as (
    insert into public.email_log as l (user_id, kind) select d.id, p_kind from due d
    on conflict (user_id, kind) do update set status = 'sending', error = null, created_at = now() where l.status = 'failed'
    returning l.id, l.user_id
  ), week as (
    insert into public.trial_extensions as t (user_id, until)
    select m.user_id, week_end from marked m
    where p_kind = 'term2_2027'
      and (public.trial_until(m.user_id) <= now() or exists (select 1 from public.trial_extensions e where e.user_id = m.user_id))
    on conflict (user_id) do update set until = greatest(t.until, excluded.until)
    returning t.user_id, t.until
  ), prefs as (
    insert into public.email_prefs as x (user_id) select m.user_id from marked m
    on conflict (user_id) do update set user_id = excluded.user_id
    returning x.user_id, x.token
  )
  select m.id, d.email, d.name, w.until, f.token
  from marked m join due d on d.id = m.user_id join prefs f on f.user_id = m.user_id left join week w on w.user_id = m.user_id;
end $$;
revoke all on function public.claim_campaign(text, int) from public, anon, authenticated;
grant execute on function public.claim_campaign(text, int) to service_role;
drop function if exists public.claim_term_campaign(int);

-- Who got which email, newest first. The emails function calls it after checking that the caller is an admin.
create or replace function public.email_log_list(p_limit int default 500)
returns table (id bigint, name text, email text, kind text, status text, at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select l.id, coalesce(p.full_name, ''), u.email::text, l.kind, l.status, l.created_at
  from public.email_log l join auth.users u on u.id = l.user_id left join public.profiles p on p.id = l.user_id
  order by l.created_at desc, l.id desc limit greatest(1, least(p_limit, 1000))
$$;
revoke all on function public.email_log_list(int) from public, anon, authenticated;
grant execute on function public.email_log_list(int) to service_role;

select cron.schedule('mo3ed-student-emails', '0 15 * * *', $job$
  select net.http_post(
    url := 'https://ijtxpyvxzcyxpslflrie.supabase.co/functions/v1/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-key', value->>'job_key'),
    body := '{"action":"run"}'::jsonb, timeout_milliseconds := 120000)
  from public.app_settings where key = 'emails' and ((value->>'enabled')::boolean
    or exists (select 1 from public.app_settings s, jsonb_array_elements(s.value) c
               where s.key = 'email_campaigns' and c->>'status' = 'scheduled'
                 and (c->>'send_on')::date <= (now() at time zone 'Africa/Cairo')::date))
$job$);
