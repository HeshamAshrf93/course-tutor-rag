-- 0042: one term subscription opens every subject, monthly limits, the real AI cost per student, and online payment (EasyKash).

-- 1) Access that belongs to the student, not to one subject ------------------------------------------
create table public.student_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  paid_until timestamptz not null,
  plan text not null default 'term' check (plan in ('term', 'review')),
  updated_at timestamptz not null default now()
);
alter table public.student_access enable row level security;
create policy "own access read" on public.student_access for select using (user_id = auth.uid() and (select public.is_active_session()));
revoke all on public.student_access from anon, authenticated;
grant select on public.student_access to authenticated;
grant all on public.student_access to service_role;

-- subjects.paid_until stays the one place every screen and check reads. The subscription is copied onto the student's
-- subjects, so nothing else has to learn about it. A subject that is already open for longer is never shortened.
create or replace function public.apply_student_access(p_user uuid) returns void
language sql security definer set search_path = public as $$
  update public.subjects s set
    access_plan = case when s.paid_until > now() and coalesce(s.access_plan, 'term') <> 'review' and a.plan = 'review' then s.access_plan else a.plan end,
    paid_until = greatest(coalesce(s.paid_until, a.paid_until), a.paid_until)
  from public.student_access a
  where a.user_id = p_user and s.user_id = p_user and a.paid_until > now()
$$;
revoke all on function public.apply_student_access(uuid) from public, anon, authenticated;
grant execute on function public.apply_student_access(uuid) to service_role;

create or replace function public.student_access_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.apply_student_access(new.user_id); return null; end $$;
revoke all on function public.student_access_changed() from public, anon, authenticated;
create trigger student_access_apply after insert or update on public.student_access
  for each row execute function public.student_access_changed();
-- A subject added later in the term opens too. AFTER insert: the insert policy requires paid_until to arrive empty.
create trigger subjects_inherit_access after insert on public.subjects
  for each row execute function public.student_access_changed();

-- 2) Limits ------------------------------------------------------------------------------------------
-- "extra" = summaries, mock exams and study plans. The numbers can be changed in app_settings without a release.
alter table public.usage_daily add column if not exists extra int not null default 0;
insert into public.app_settings (key, value) values ('usage_limits', jsonb_build_object(
  'month', jsonb_build_object('lesson', 150, 'question', 200, 'extra', 150, 'vision', 150),
  'trial', jsonb_build_object('lesson', 15, 'question', 40, 'extra', 20, 'vision', 40),
  'exam_months', jsonb_build_array(1, 6))) on conflict (key) do nothing;

-- What the student has used and may use now. Paid: this calendar month in Cairo. Free week: the whole week.
create or replace function public.quota_of(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_paid boolean; v_set jsonb; v_from date; v_x int := 1; v_max jsonb; v_today date := (now() at time zone 'Africa/Cairo')::date; u record;
begin
  select value into v_set from public.app_settings where key = 'usage_limits';
  v_paid := exists (select 1 from public.subjects s where s.user_id = p_user and s.paid_until > now())
         or exists (select 1 from public.student_access a where a.user_id = p_user and a.paid_until > now());
  if v_paid then
    v_from := date_trunc('month', v_today)::date; v_max := v_set->'month';
    if v_set->'exam_months' @> to_jsonb(extract(month from v_today)::int) then v_x := 2; end if;
  else
    v_from := (public.trial_until(p_user) - interval '7 days')::date; v_max := v_set->'trial';
  end if;
  select coalesce(sum(lessons), 0) l, coalesce(sum(questions), 0) q, coalesce(sum(extra), 0) x, coalesce(sum(vision), 0) v
    into u from public.usage_daily where user_id = p_user and day >= v_from;
  return jsonb_build_object('paid', v_paid,
    'renews', case when v_paid then to_char(date_trunc('month', v_today) + interval '1 month', 'YYYY-MM-DD') end,
    'used', jsonb_build_object('lesson', u.l, 'question', u.q, 'extra', u.x, 'vision', u.v),
    'max', jsonb_build_object('lesson', (v_max->>'lesson')::int * v_x, 'question', (v_max->>'question')::int * v_x,
                              'extra', (v_max->>'extra')::int * v_x, 'vision', (v_max->>'vision')::int * v_x));
end $$;
revoke all on function public.quota_of(uuid) from public, anon, authenticated;
grant execute on function public.quota_of(uuid) to service_role;

create or replace function public.my_quota() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_active_session() then public.quota_of(auth.uid()) end $$;
revoke all on function public.my_quota() from public, anon;
grant execute on function public.my_quota() to authenticated;

-- Takes one use, or says which limit stopped it: ok | daily_limit | month_limit | trial_limit.
create or replace function public.use_quota(p_user uuid, p_kind text, p_daily int) returns text
language plpgsql security definer set search_path = public as $$
declare q jsonb; v int;
begin
  if p_kind not in ('lesson', 'question', 'extra', 'vision') then raise exception 'bad kind'; end if;
  insert into public.usage_daily (user_id) values (p_user) on conflict do nothing;
  perform 1 from public.usage_daily where user_id = p_user and day = current_date for update;   -- one at a time per student
  q := public.quota_of(p_user);
  if (q->'used'->>p_kind)::int >= (q->'max'->>p_kind)::int then
    return case when (q->>'paid')::boolean then 'month_limit' else 'trial_limit' end;
  end if;
  update public.usage_daily set
      lessons = lessons + (p_kind = 'lesson')::int, questions = questions + (p_kind = 'question')::int,
      extra = extra + (p_kind = 'extra')::int, vision = vision + (p_kind = 'vision')::int
    where user_id = p_user and day = current_date
      and case p_kind when 'lesson' then lessons when 'question' then questions when 'extra' then extra else vision end < p_daily
    returning 1 into v;
  return case when v is null then 'daily_limit' else 'ok' end;
end $$;
revoke all on function public.use_quota(uuid, text, int) from public, anon, authenticated;
grant execute on function public.use_quota(uuid, text, int) to service_role;

-- Gives a use back when our side failed, so a provider outage never eats the student's month.
create or replace function public.refund_quota(p_user uuid, p_kind text) returns void
language sql security definer set search_path = public as $$
  update public.usage_daily set
      lessons = greatest(0, lessons - (p_kind = 'lesson')::int), questions = greatest(0, questions - (p_kind = 'question')::int),
      extra = greatest(0, extra - (p_kind = 'extra')::int), vision = greatest(0, vision - (p_kind = 'vision')::int)
    where user_id = p_user and day = current_date $$;
revoke all on function public.refund_quota(uuid, text) from public, anon, authenticated;
grant execute on function public.refund_quota(uuid, text) to service_role;

-- 3) What each student really costs -------------------------------------------------------------------
create table public.ai_usage (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  fn text not null, provider text not null, model text not null,
  tokens_in int not null default 0, tokens_out int not null default 0,
  usd numeric(12, 8) not null default 0        -- at the paid list price; 0 for providers used on a free plan
);
create index on public.ai_usage (at desc);
create index on public.ai_usage (user_id, at desc);
alter table public.ai_usage enable row level security;   -- no policies: only the server writes, only the function below reads
revoke all on public.ai_usage from anon, authenticated;
grant all on public.ai_usage to service_role;
insert into public.app_settings (key, value) values ('usd_egp', '54') on conflict (key) do nothing;

create or replace function public.admin_ai_costs(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r numeric; t0 timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select coalesce((value#>>'{}')::numeric, 54) into r from public.app_settings where key = 'usd_egp';
  r := coalesce(r, 54);
  return jsonb_build_object('rate', r, 'since', (select min(at) from public.ai_usage),
    'total', (select round(coalesce(sum(usd), 0) * r, 2) from public.ai_usage where at >= t0),
    'calls', (select count(*) from public.ai_usage where at >= t0),
    'by_fn', coalesce((select jsonb_agg(x order by x.egp desc) from (
        select fn, count(*) as calls, round(sum(usd) * r, 2) as egp from public.ai_usage where at >= t0 group by fn) x), '[]'::jsonb),
    'students', coalesce((select jsonb_agg(x order by x.egp desc) from (
        select a.user_id as id, max(p.full_name) as name, max(u.email) as email, count(*) as calls, round(sum(a.usd) * r, 2) as egp,
               public.quota_of(a.user_id) as quota
        from public.ai_usage a join auth.users u on u.id = a.user_id left join public.profiles p on p.id = a.user_id
        where a.at >= t0 and a.fn not in ('evals', 'assistant') group by a.user_id order by sum(a.usd) desc limit 50) x), '[]'::jsonb));
end $$;
revoke all on function public.admin_ai_costs(int) from public, anon;
grant execute on function public.admin_ai_costs(int) to authenticated;

-- 4) Online payment -----------------------------------------------------------------------------------
alter table public.payment_requests drop constraint if exists payment_requests_method_check;
alter table public.payment_requests add constraint payment_requests_method_check check (method in ('vodafone_cash', 'instapay', 'easykash'));
alter table public.payment_requests add column if not exists checkout_url text;
alter table public.payment_requests add column if not exists checkout_ref text;

-- 5) Launch offer: the first N term subscribers pay less. The server prices with this same function, and the public pages show it.
-- A place is taken while a request is open and kept once it is approved; a request that expires or is rejected gives it back.
insert into public.app_settings (key, value) values ('launch_offer', '{"price": 400, "slots": 50}') on conflict (key) do nothing;
create or replace function public.launch_offer() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('price', (s.value->>'price')::int, 'slots', (s.value->>'slots')::int,
    'left', greatest(0, (s.value->>'slots')::int - (select count(*)::int from public.payment_requests r
       where r.plan = 'term' and r.amount > 0 and r.original_amount = (s.value->>'price')::int and r.status in ('pending', 'submitted', 'approved'))))
  from public.app_settings s where s.key = 'launch_offer' $$;
revoke all on function public.launch_offer() from public;
grant execute on function public.launch_offer() to anon, authenticated, service_role;
