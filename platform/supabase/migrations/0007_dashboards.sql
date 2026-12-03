-- 0007: data for the professor dashboard (daily activity) and the owner dashboard (business overview).

-- Professor report: + daily active students (30 days), + pages and upload date per lecture.
create or replace function public.course_report(p_course uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; c record;
begin
  select * into c from public.courses where id = p_course;
  if not found or not (c.owner_id = auth.uid() or exists (select 1 from public.admins where user_id = auth.uid())) then
    raise exception 'forbidden';
  end if;
  with m as (
    select m.user_id, s.paid_until from public.course_members m join public.subjects s on s.id = m.subject_id where m.course_id = p_course
  ), ev as (
    select e.* from public.learning_events e
    join public.sections sc on sc.id = e.section_id join public.documents d on d.id = sc.document_id
    where d.course_id = p_course and e.user_id in (select user_id from m)
  )
  select jsonb_build_object(
    'members', (select count(*) from m),
    'paid', (select count(*) from m where paid_until > now()),
    'university_share', c.university_share,
    'university_due', (select count(*) from m where paid_until > now()) * c.university_share,
    'active_7d', (select count(distinct user_id) from ev where created_at > now() - interval '7 days'),
    'lessons_done', (select count(*) from ev where kind = 'lesson_done'),
    'checks', (select count(*) from ev where kind in ('check_right', 'check_wrong')),
    'check_accuracy', (select round(100.0 * count(*) filter (where kind = 'check_right') / nullif(count(*), 0))
                       from ev where kind in ('check_right', 'check_wrong')),
    'daily_active', (select jsonb_agg(jsonb_build_object('day', g.day::date, 'n',
                       (select count(distinct user_id) from ev where created_at::date = g.day::date)) order by g.day)
                     from generate_series(current_date - 29, current_date, interval '1 day') as g(day)),
    'lectures', coalesce((select jsonb_agg(x order by (x->>'created_at')) from (
        select jsonb_build_object('id', d.id, 'title', d.title, 'pages', d.page_count, 'created_at', d.created_at,
          'done', count(e.*) filter (where e.kind = 'lesson_done'),
          'checks', count(e.*) filter (where e.kind in ('check_right', 'check_wrong')),
          'accuracy', round(100.0 * count(e.*) filter (where e.kind = 'check_right')
                      / nullif(count(e.*) filter (where e.kind in ('check_right', 'check_wrong')), 0))) as x
        from public.documents d left join public.sections sc on sc.document_id = d.id
        left join ev e on e.section_id = sc.id
        where d.course_id = p_course group by d.id) q), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- Owner dashboard. AI cost is an estimate from lesson/question counts (EGP per call), until token-level logging exists.
create or replace function public.admin_overview(p_days int default 30, p_cost_lesson numeric default 0.40, p_cost_question numeric default 0.10)
returns jsonb language plpgsql stable security definer set search_path = public, auth, storage as $$
declare
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  t0 timestamptz := now() - make_interval(days => d);
  tp timestamptz := now() - make_interval(days => 2 * d);
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  with pay as (
    select p.*, s.course_id, coalesce(c.university_share, 0) as share
    from public.payment_requests p join public.subjects s on s.id = p.subject_id
    left join public.courses c on c.id = s.course_id
    where p.status = 'approved' and p.reviewed_at >= tp
  ), usage as (
    select day, sum(lessons) as lessons, sum(questions) as questions from public.usage_daily where day >= tp::date group by day
  ), paid_users as (
    select distinct user_id from public.payment_requests where status = 'approved'
  ), cohort as (
    select u.id, u.created_at from auth.users u where u.created_at >= t0
  ), trial_end as (   -- users whose free week ended in each window
    select u.id, (u.created_at + interval '7 days') as ended from auth.users u
    where u.created_at + interval '7 days' between tp and now()
  )
  select jsonb_build_object(
    'days', d,
    'revenue', (select coalesce(sum(amount), 0) from pay where reviewed_at >= t0),
    'revenue_prev', (select coalesce(sum(amount), 0) from pay where reviewed_at < t0),
    'new_subs', (select count(*) from pay where reviewed_at >= t0),
    'new_subs_prev', (select count(*) from pay where reviewed_at < t0),
    'university_share', (select coalesce(sum(share), 0) from pay where reviewed_at >= t0),
    'trial_now', (select count(*) from auth.users u where u.created_at > now() - interval '7 days'
                  and u.id not in (select user_id from paid_users)),
    'trial_now_prev', (select count(*) from auth.users u where u.created_at between t0 - interval '7 days' and t0),
    'conversion', (select round(100.0 * count(*) filter (where id in (select user_id from paid_users)) / nullif(count(*), 0))
                   from trial_end where ended >= t0),
    'conversion_prev', (select round(100.0 * count(*) filter (where id in (select user_id from paid_users)) / nullif(count(*), 0))
                        from trial_end where ended < t0),
    'ai_cost', (select round(coalesce(sum(lessons * p_cost_lesson + questions * p_cost_question), 0)) from usage where day >= t0::date),
    'ai_cost_prev', (select round(coalesce(sum(lessons * p_cost_lesson + questions * p_cost_question), 0)) from usage where day < t0::date),
    'series', (select jsonb_agg(jsonb_build_object(
                  'day', g.day::date,
                  'revenue', (select coalesce(sum(amount), 0) from pay where reviewed_at::date = g.day::date),
                  'ai_cost', (select round(coalesce(sum(lessons * p_cost_lesson + questions * p_cost_question), 0)) from usage where day = g.day::date))
                order by g.day)
               from generate_series(t0::date, current_date, interval '1 day') as g(day)),
    'funnel', jsonb_build_object(
      'signed', (select count(*) from cohort),
      'started', (select count(*) from cohort where exists (select 1 from public.usage_daily x where x.user_id = cohort.id and x.lessons > 0)),
      'trial_done', (select count(*) from cohort where created_at < now() - interval '7 days'),
      'subscribed', (select count(*) from cohort where id in (select user_id from paid_users))),
    'pending_payments', (select count(*) from public.payment_requests where status = 'submitted'),
    'universities', coalesce((select jsonb_agg(x order by (x->>'students')::int desc) from (
        select jsonb_build_object('university', c.university, 'faculty', c.faculty,
          'students', count(m.user_id), 'paid', count(m.user_id) filter (where s.paid_until > now()),
          'due', sum(case when s.paid_until > now() then c.university_share else 0 end),
          'active', bool_or(c.active)) as x
        from public.courses c left join public.course_members m on m.course_id = c.id
        left join public.subjects s on s.id = m.subject_id
        group by c.university, c.faculty) q), '[]'::jsonb),
    'top_subjects', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('name', name, 'students', count(distinct user_id),
          'lessons', count(*) filter (where kind = 'lesson_done'),
          'accuracy', round(100.0 * count(*) filter (where kind = 'check_right')
                      / nullif(count(*) filter (where kind in ('check_right', 'check_wrong')), 0))) as x
        from (select e.user_id, e.kind, coalesce(co.name, su.name) as name
              from public.learning_events e
              join public.sections sc on sc.id = e.section_id join public.documents dd on dd.id = sc.document_id
              left join public.courses co on co.id = dd.course_id left join public.subjects su on su.id = dd.subject_id
              where e.created_at > now() - interval '7 days') t
        where name is not null group by name order by count(*) filter (where kind = 'lesson_done') desc limit 5) q), '[]'::jsonb),
    'health', jsonb_build_object(
      'ai_today', (select coalesce(sum(lessons + questions), 0) from public.usage_daily where day = current_date),
      'lessons_today', (select coalesce(sum(lessons), 0) from public.usage_daily where day = current_date),
      'db_bytes', pg_database_size(current_database()),
      'receipts_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'receipts')),
    'alerts', jsonb_build_object(
      'ip_blocked_today', (select count(*) from public.account_origins where blocked_reason is not null and created_at::date = current_date),
      'old_pending', (select count(*) from public.payment_requests where status = 'submitted' and submitted_at < now() - interval '24 hours'),
      'weak_lectures', coalesce((select jsonb_agg(x) from (
          select jsonb_build_object('title', dd.title, 'course', coalesce(co.name, su.name),
            'accuracy', round(100.0 * count(*) filter (where e.kind = 'check_right') / count(*))) as x
          from public.learning_events e
          join public.sections sc on sc.id = e.section_id join public.documents dd on dd.id = sc.document_id
          left join public.courses co on co.id = dd.course_id left join public.subjects su on su.id = dd.subject_id
          where e.kind in ('check_right', 'check_wrong') and e.created_at > now() - interval '30 days'
          group by dd.id, dd.title, co.name, su.name
          having count(*) >= 10 and count(*) filter (where e.kind = 'check_right') < count(*) * 0.5
          order by count(*) filter (where e.kind = 'check_right')::numeric / count(*) limit 3) q), '[]'::jsonb))
  ) into r;
  return r;
end $$;

revoke all on function public.admin_overview(int, numeric, numeric) from public, anon;
grant execute on function public.admin_overview(int, numeric, numeric) to authenticated;
