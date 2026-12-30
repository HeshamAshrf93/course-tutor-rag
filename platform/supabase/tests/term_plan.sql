-- Checks for 0042. Run on a throwaway database that has all migrations: psql -v ON_ERROR_STOP=1 -f term_plan.sql
begin;
insert into auth.users (id, email, email_confirmed_at, created_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'paid@x.com', now(), now() - interval '40 days'),
  ('00000000-0000-0000-0000-0000000000a2', 'trial@x.com', now(), now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000a3', 'admin@x.com', now(), now() - interval '40 days');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000a3');
insert into public.subjects (id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'DS'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 'OS'),
  ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a2', 'Other student');
do $$
declare a uuid := '00000000-0000-0000-0000-0000000000a1'; t uuid := '00000000-0000-0000-0000-0000000000a2'; q jsonb; i int; m int; d timestamptz := now() + interval '60 days';
begin
  -- a longer summer subject is never shortened, and one subscription opens all subjects, also the ones added later
  update subjects set paid_until = now() + interval '90 days', access_plan = 'summer' where id = '00000000-0000-0000-0000-0000000000b2';
  insert into student_access (user_id, paid_until, plan) values (a, d, 'review');
  assert (select access_plan = 'review' and paid_until = d from subjects where id = '00000000-0000-0000-0000-0000000000b1'), 'review opens the subject';
  assert (select access_plan = 'summer' from subjects where id = '00000000-0000-0000-0000-0000000000b2'), 'review does not take the lessons away from a fuller plan';
  update student_access set plan = 'term' where user_id = a;
  assert (select access_plan = 'term' and paid_until = d from subjects where id = '00000000-0000-0000-0000-0000000000b1'), 'upgrade';
  assert (select access_plan = 'term' and paid_until > d from subjects where id = '00000000-0000-0000-0000-0000000000b2'), 'not shortened';
  insert into subjects (id, user_id, name) values ('00000000-0000-0000-0000-0000000000b3', a, 'New one');
  assert (select paid_until = d from subjects where id = '00000000-0000-0000-0000-0000000000b3'), 'a new subject opens';
  assert (select paid_until is null from subjects where id = '00000000-0000-0000-0000-0000000000b9'), 'nobody else opens';
  -- quota: free week in total
  for i in 1..15 loop assert use_quota(t, 'lesson', 25) = 'ok', 'trial lesson ' || i; end loop;
  assert use_quota(t, 'lesson', 25) = 'trial_limit', 'trial cap';
  assert use_quota(t, 'question', 40) = 'ok', 'kinds are separate';
  perform refund_quota(t, 'lesson');
  assert use_quota(t, 'lesson', 25) = 'ok', 'refund gives one back';
  -- quota: month
  m := (quota_of(a)->'max'->>'lesson')::int;
  assert m = case when extract(month from now() at time zone 'Africa/Cairo') in (1, 6) then 300 else 150 end, 'exam months are doubled';
  assert use_quota(a, 'lesson', 1) = 'ok' and use_quota(a, 'lesson', 1) = 'daily_limit', 'daily limit still works';
  update usage_daily set lessons = m where user_id = a and day = current_date;
  assert use_quota(a, 'lesson', 9999) = 'month_limit', 'month cap';
  update usage_daily set day = current_date - 40 where user_id = a;
  assert use_quota(a, 'lesson', 25) = 'ok', 'a new month starts again';
  -- launch places
  assert (launch_offer()->>'left')::int = 50, 'all places';
  insert into payment_requests (user_id, subject_id, ref, amount, original_amount, method, plan, status) values
    (a, '00000000-0000-0000-0000-0000000000b1', 'M3-100001', 350, 400, 'easykash', 'term', 'approved'),
    (a, '00000000-0000-0000-0000-0000000000b1', 'M3-100002', 400, 400, 'instapay', 'term', 'expired'),
    (a, '00000000-0000-0000-0000-0000000000b1', 'M3-100003', 0, 400, 'instapay', 'term', 'approved'),
    (a, '00000000-0000-0000-0000-0000000000b1', 'M3-100004', 150, 150, 'instapay', 'review', 'approved');
  assert (launch_offer()->>'left')::int = 49, 'only real term payments take a place';
  -- who may do what
  assert not has_function_privilege('authenticated', 'public.use_quota(uuid, text, int)', 'execute'), 'quota is the server''s';
  assert not has_function_privilege('authenticated', 'public.refund_quota(uuid, text)', 'execute'), 'no self refund';
  assert not has_function_privilege('authenticated', 'public.quota_of(uuid)', 'execute'), 'only own quota';
  assert not has_table_privilege('authenticated', 'public.student_access', 'insert') and not has_table_privilege('authenticated', 'public.student_access', 'update'), 'no self access';
  assert not has_table_privilege('authenticated', 'public.ai_usage', 'select'), 'costs are private';
  insert into ai_usage (user_id, fn, provider, model, tokens_in, tokens_out, usd) values (a, 'lesson', 'groq', 'x', 1000, 1000, 0.01), (null, 'evals', 'groq', 'x', 1, 1, 0.5);
  begin perform admin_ai_costs(30); assert false, 'student must be refused'; exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', true);
  q := admin_ai_costs(30);
  assert (q->>'total')::numeric = 27.54 and jsonb_array_length(q->'students') = 1 and (q->'students'->0->>'egp')::numeric = 0.54, 'costs ' || q::text;
end $$;
rollback;
\echo 'term_plan: ok'
