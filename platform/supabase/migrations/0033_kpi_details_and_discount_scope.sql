-- 0033 (Hesham, 26 Dec 2026)
-- 1) Discounts can cover a number of subjects and one kind of package:
--      plans  the packages it applies to (null = any)
--      batch  rows given together ("3 subjects"): each payment takes at most one of them
--      kind 'percent_once' = a percent (100 = free) used up by one subject; 'percent' stays the standing one
-- 2) admin_kpi_rows(): the rows behind each number on the dashboard.

alter table public.discounts add column if not exists plans text[];
alter table public.discounts add column if not exists batch uuid;
alter table public.discounts drop constraint if exists discounts_kind_check;
alter table public.discounts add constraint discounts_kind_check check (kind in ('personal', 'share', 'percent', 'percent_once'));
alter table public.discounts drop constraint if exists discounts_percent_range;
alter table public.discounts add constraint discounts_percent_range check (kind not in ('percent', 'percent_once') or amount between 1 and 100);
alter table public.discounts drop constraint if exists discounts_plans_known;
alter table public.discounts add constraint discounts_plans_known
  check (plans is null or (cardinality(plans) > 0 and plans <@ array['term', 'summer', 'review', 'upgrade', 'bundle3']));
create index if not exists discounts_batch on public.discounts (batch) where batch is not null;

-- Every condition here is the same one admin_overview() / admin_live() counts with, so the list always adds up to the number.
create or replace function public.admin_kpi_rows(p_key text, p_days int default 30, p_cost_lesson numeric default 0.40, p_cost_question numeric default 0.10)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  t0 timestamptz := now() - make_interval(days => d);
  today date := (now() at time zone 'Africa/Cairo')::date;
  first_day date;
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  if p_key in ('revenue', 'new_subs', 'net') then
    select jsonb_build_object('type', 'payments', 'total', count(*), 'rows', coalesce(jsonb_agg(x order by x.at desc) filter (where x.n <= 500), '[]'::jsonb)) into r
    from (select row_number() over (order by p.reviewed_at desc) as n, p.reviewed_at as at, pr.full_name as name, u.email, s.name as subject,
                 coalesce(p.plan, 'term') as plan, p.amount, coalesce(p.original_amount, p.amount) as price, p.ref
          from public.payment_requests p join public.subjects s on s.id = p.subject_id
          join auth.users u on u.id = p.user_id left join public.profiles pr on pr.id = p.user_id
          where p.status = 'approved' and p.reviewed_at >= t0) x;

  elsif p_key in ('trial_now', 'conversion', 'signed', 'started', 'trial_done', 'subscribed') then
    select jsonb_build_object('type', 'students', 'total', count(*), 'rows', coalesce(jsonb_agg(x order by x.joined desc) filter (where x.n <= 500), '[]'::jsonb)) into r
    from (select row_number() over (order by u.created_at desc) as n, pr.full_name as name, u.email, pr.university, u.created_at as joined,
                 u.created_at + interval '7 days' as trial_ends, y.paid,
                 (select coalesce(sum(g.lessons), 0) from public.usage_daily g where g.user_id = u.id) as lessons
          from auth.users u left join public.profiles pr on pr.id = u.id
          cross join lateral (select exists (select 1 from public.payment_requests p where p.user_id = u.id and p.status = 'approved') as paid) y
          where case p_key
            when 'trial_now' then u.created_at > now() - interval '7 days' and not y.paid
            when 'conversion' then u.created_at + interval '7 days' between t0 and now()
            when 'signed' then u.created_at >= t0
            when 'started' then u.created_at >= t0 and exists (select 1 from public.usage_daily g where g.user_id = u.id and g.lessons > 0)
            when 'trial_done' then u.created_at >= t0 and u.created_at < now() - interval '7 days'
            else u.created_at >= t0 and y.paid end) x;

  elsif p_key in ('ai_cost', 'ai_today', 'lessons_today') then
    first_day := case when p_key = 'ai_cost' then t0::date else current_date end;
    select jsonb_build_object('type', 'usage', 'total', count(*), 'rows', coalesce(jsonb_agg(x order by x.cost desc) filter (where x.n <= 500), '[]'::jsonb)) into r
    from (select row_number() over (order by sum(g.lessons * p_cost_lesson + g.questions * p_cost_question) desc) as n, max(pr.full_name) as name, max(u.email) as email,
                 sum(g.lessons) as lessons, sum(g.questions) as questions, round(sum(g.lessons * p_cost_lesson + g.questions * p_cost_question), 1) as cost
          from public.usage_daily g join auth.users u on u.id = g.user_id left join public.profiles pr on pr.id = g.user_id
          where g.day >= first_day and (g.lessons > 0 or (p_key <> 'lessons_today' and g.questions > 0))
          group by g.user_id) x;

  elsif p_key in ('online', 'active_today', 'active_7d') then
    select jsonb_build_object('type', 'active', 'total', count(*), 'rows', coalesce(jsonb_agg(x order by x.last_seen desc nulls last) filter (where x.n <= 500), '[]'::jsonb)) into r
    from (select row_number() over (order by up.last_seen desc nulls last) as n, pr.full_name as name, u.email, pr.university, up.last_seen,
                 (select count(*) from public.daily_active a where a.user_id = u.id and a.day > today - 7) as days
          from auth.users u left join public.profiles pr on pr.id = u.id left join public.user_presence up on up.user_id = u.id
          where case p_key
            when 'online' then up.last_seen > now() - interval '3 minutes'
            when 'active_today' then exists (select 1 from public.daily_active a where a.user_id = u.id and a.day = today)
            else exists (select 1 from public.daily_active a where a.user_id = u.id and a.day > today - 7) end) x;

  elsif p_key in ('visitors_today', 'visitors_7d') then
    -- Visitors are anonymous by design (a random id, no name or IP), so this is counts only.
    first_day := case when p_key = 'visitors_today' then today else today - 6 end;
    select jsonb_build_object('type', 'visitors', 'total', count(*),
        'signed_in', count(*) filter (where v.signed), 'anonymous', count(*) filter (where not v.signed),
        'new', count(*) filter (where v.seen >= first_day), 'returning', count(*) filter (where v.seen < first_day),
        'rows', (select jsonb_agg(jsonb_build_object('day', g::date, 'visitors', (select count(*) from public.site_visits s where s.day = g::date),
                   'signed_in', (select count(*) from public.site_visits s where s.day = g::date and s.signed_in)) order by g desc)
                 from generate_series(first_day, today, interval '1 day') g)) into r
    from (select s.visitor, bool_or(s.signed_in) as signed, (select min(o.day) from public.site_visits o where o.visitor = s.visitor) as seen
          from public.site_visits s where s.day >= first_day group by s.visitor) v;

  else raise exception 'bad_key';
  end if;
  return r;
end $$;
revoke all on function public.admin_kpi_rows(text, int, numeric, numeric) from public, anon;
grant execute on function public.admin_kpi_rows(text, int, numeric, numeric) to authenticated;
