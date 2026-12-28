-- 0037 (Hesham, 27 Dec 2026): one promotional email at the start of the second term, on a date the admin picks.
-- Students whose free week is over get a new one with it. After the campaign, the automatic emails turn on.
-- Nothing is sent until the admin schedules it from the dashboard.

-- ---------- a free week that can be given again ----------
create table if not exists public.trial_extensions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.trial_extensions enable row level security;   -- no policies: students can never write their own
revoke all on public.trial_extensions from anon, authenticated;
grant select, insert, update on public.trial_extensions to service_role;

create or replace function public.trial_until(p_user uuid) returns timestamptz
language sql stable security definer set search_path = public, auth as $$
  select greatest(u.created_at + interval '7 days', (select x.until from public.trial_extensions x where x.user_id = u.id))
  from auth.users u where u.id = p_user
$$;
revoke all on function public.trial_until(uuid) from public, anon, authenticated;
grant execute on function public.trial_until(uuid) to service_role;

-- The student's own end date, for the "days left" chip. The server decides access on its own, below.
create or replace function public.my_trial_until() returns timestamptz
language sql stable security definer set search_path = public as $$ select public.trial_until(auth.uid()) $$;
revoke all on function public.my_trial_until() from public, anon;
grant execute on function public.my_trial_until() to authenticated;

-- Same as 0022, but the trial check uses trial_until.
create or replace function public.document_access(p_user uuid, p_document uuid, p_kind text, p_free_lessons int, p_free_questions int)
returns text language plpgsql stable security definer set search_path = public, auth as $$
declare d record; v_paid timestamptz; v_plan text;
begin
  select user_id, subject_id, course_id into d from public.documents where id = p_document;
  if not found then return 'locked'; end if;
  if d.course_id is not null then
    if exists (select 1 from public.courses where id = d.course_id and owner_id = p_user) then return 'paid'; end if;
    select s.paid_until, s.access_plan into v_paid, v_plan from public.course_members m join public.subjects s on s.id = m.subject_id
      where m.course_id = d.course_id and m.user_id = p_user;
    if not found then return 'locked'; end if;
  else
    if d.user_id <> p_user then return 'locked'; end if;
    select paid_until, access_plan into v_paid, v_plan from public.subjects where id = d.subject_id;
  end if;
  if v_paid is not null and v_paid > now() then
    if v_plan = 'review' and p_kind = 'lesson' then return 'review_only'; end if;
    return 'paid';
  end if;
  if now() < public.trial_until(p_user) then return 'trial'; end if;
  return 'locked';
end $$;
revoke all on function public.document_access(uuid, uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.document_access(uuid, uuid, text, int, int) to service_role;

-- Same as 0032, but the stages follow trial_until.
create or replace function public.admin_crm() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(r order by r.created_at desc) from (
    select x.*,
      case
        when x.paid > 0 then 'paid'
        when x.ever_paid then 'expired'
        when now() >= x.trial_ends then 'trial_over'
        when x.docs = 0 and x.parts = 0 then 'new'
        when x.trial_ends - now() < interval '2 days' then 'trial_ending'
        else 'trial'
      end as stage
    from (
      select u.id, u.email, u.created_at, public.trial_until(u.id) as trial_ends,
             p.full_name as name, p.university, p.faculty, p.study_year,
             (select count(*) from public.subjects s where s.user_id = u.id and s.paid_until > now()) as paid,
             exists (select 1 from public.subjects s where s.user_id = u.id and s.paid_until is not null) as ever_paid,
             (select count(*) from public.documents d where d.user_id = u.id) as docs,
             (select count(distinct e.section_id) from public.learning_events e where e.user_id = u.id) as parts,
             (select count(*) from public.questions q where q.user_id = u.id) as questions,
             greatest(u.last_sign_in_at, (select last_seen from public.user_presence pr where pr.user_id = u.id),
                      (select max(e.created_at) from public.learning_events e where e.user_id = u.id)) as last_seen,
             coalesce(c.phone, p.phone, (select r.sender from public.payment_requests r where r.user_id = u.id and r.sender ~ '^[0-9+ ]{8,}$'
                                order by r.created_at desc limit 1)) as phone,
             coalesce(c.tags, '{}') as tags, c.follow_up_at, c.follow_up_note,
             (select count(*) from public.crm_notes n where n.user_id = u.id) as notes,
             (select max(n.created_at) from public.crm_notes n where n.user_id = u.id and n.body like 'واتساب:%') as contacted_at
      from auth.users u
      left join public.profiles p on p.id = u.id
      left join public.crm_students c on c.user_id = u.id
      order by u.created_at desc limit 3000
    ) x
  ) r), '[]'::jsonb);
end $$;
revoke all on function public.admin_crm() from public, anon;

-- ---------- the campaign ----------
alter table public.email_log drop constraint if exists email_log_kind_check;
alter table public.email_log add constraint email_log_kind_check check (kind in ('start', 'trial_ending', 'term2_2027'));

insert into public.app_settings (key, value) values
  ('email_campaign', '{"kind": "term2_2027", "send_on": "2027-02-08", "status": "draft"}'::jsonb)
on conflict (key) do nothing;

-- Takes the next students for the campaign, and gives a new free week to those whose week is over.
-- Works only when the campaign is scheduled and its day has come (Cairo). One email per student; a failed one can be tried again.
create or replace function public.claim_term_campaign(p_limit int default 80)
returns table (log_id bigint, email text, name text, free_until timestamptz, token text)
language plpgsql security definer set search_path = public, auth as $$
#variable_conflict use_column
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  week_end timestamptz := ((today + 8)::timestamp at time zone 'Africa/Cairo') - interval '1 second';   -- end of the 7th day from today
begin
  if not exists (select 1 from public.app_settings where key = 'email_campaign' and value->>'status' = 'scheduled'
                 and (value->>'send_on')::date <= today) then return; end if;
  return query
  with due as (
    select u.id, u.email::text as email, coalesce(p.full_name, '') as name, u.created_at
    from auth.users u left join public.profiles p on p.id = u.id
    where u.email is not null and u.email_confirmed_at is not null
      and not exists (select 1 from public.admins a where a.user_id = u.id)
      and not exists (select 1 from public.email_prefs x where x.user_id = u.id and x.opted_out_at is not null)
      and not exists (select 1 from public.crm_students c where c.user_id = u.id and 'ممنوع التواصل' = any (c.tags))
      and not exists (select 1 from public.email_log o where o.user_id = u.id and o.kind = 'term2_2027' and o.status <> 'failed')
    order by u.created_at desc limit greatest(0, least(p_limit, 90))
  ), marked as (
    insert into public.email_log as l (user_id, kind) select d.id, 'term2_2027' from due d
    on conflict (user_id, kind) do update set status = 'sending', error = null, created_at = now() where l.status = 'failed'
    returning l.id, l.user_id
  ), week as (
    insert into public.trial_extensions as t (user_id, until)
    select m.user_id, week_end from marked m
    where public.trial_until(m.user_id) <= now() or exists (select 1 from public.trial_extensions e where e.user_id = m.user_id)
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
revoke all on function public.claim_term_campaign(int) from public, anon, authenticated;
grant execute on function public.claim_term_campaign(int) to service_role;

-- The same daily job (same name, so this replaces it): it now also runs when a campaign is scheduled.
select cron.schedule('mo3ed-student-emails', '0 15 * * *', $job$
  select net.http_post(
    url := 'https://ijtxpyvxzcyxpslflrie.supabase.co/functions/v1/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-key', value->>'job_key'),
    body := '{"action":"run"}'::jsonb, timeout_milliseconds := 120000)
  from public.app_settings where key = 'emails' and ((value->>'enabled')::boolean
    or exists (select 1 from public.app_settings c where c.key = 'email_campaign' and c.value->>'status' = 'scheduled'
               and (c.value->>'send_on')::date <= (now() at time zone 'Africa/Cairo')::date))
$job$);

-- ---------- term end ----------
-- Hesham, 28 Dec 2026: the second term closes on 15 July (it was 30 September), so the summer course is its own package.
-- With 21 days, a term subject paid on 6 or 7 February closed on 28 February; 30 days gives it the second term.
-- Only new payments use this. Subjects already paid keep the end date saved with them.
update public.app_settings set value = '{"ends": ["02-29", "07-15"], "grace_days": 30}'::jsonb, updated_at = now() where key = 'term_ends';
