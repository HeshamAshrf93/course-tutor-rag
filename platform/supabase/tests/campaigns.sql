-- Checks for 0037 and 0038. Run on a throwaway database that has all migrations: psql -v ON_ERROR_STOP=1 -f campaigns.sql
begin;
insert into auth.users (id, email, email_confirmed_at, created_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'old@x.com', now(), now() - interval '40 days'),      -- free week over
  ('00000000-0000-0000-0000-0000000000a2', 'new@x.com', now(), now() - interval '2 days'),       -- still in the free week
  ('00000000-0000-0000-0000-0000000000a3', 'stopped@x.com', now(), now() - interval '40 days'),  -- unsubscribed
  ('00000000-0000-0000-0000-0000000000a4', 'unconfirmed@x.com', null, now() - interval '40 days'),
  ('00000000-0000-0000-0000-0000000000a5', 'admin@x.com', now(), now() - interval '40 days'),
  ('00000000-0000-0000-0000-0000000000a6', 'nocontact@x.com', now(), now() - interval '40 days');
insert into public.email_prefs (user_id, opted_out_at) values ('00000000-0000-0000-0000-0000000000a3', now());
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000a5');
insert into public.crm_students (user_id, tags) values ('00000000-0000-0000-0000-0000000000a6', array['ممنوع التواصل']);
insert into public.subjects (id, user_id, name) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'DS');
insert into public.documents (id, user_id, subject_id, title, page_count) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', 'L1', 1);
do $$
declare n int; r record; a text; old uuid := '00000000-0000-0000-0000-0000000000a1'; doc uuid := '00000000-0000-0000-0000-0000000000c1';
begin
  assert (select jsonb_agg(c->>'status') from app_settings, jsonb_array_elements(value) c where key = 'email_campaigns') = '["draft", "draft", "draft", "draft"]'::jsonb, 'all drafts at first';
  assert (select (value->>'grace_days')::int from app_settings where key = 'term_ends') = 30, 'grace';
  assert (select value->'ends' from app_settings where key = 'term_ends') = '["02-29", "07-15"]'::jsonb, 'term ends';
  assert document_access(old, doc, 'lesson', 0, 0) = 'locked', 'locked before';
  select count(*) into n from claim_campaign('term2_2027', 80); assert n = 0, 'draft sends nothing';
  update app_settings set value = jsonb_build_array(jsonb_build_object('kind', 'term2_2027', 'status', 'scheduled', 'send_on', ((now() at time zone 'Africa/Cairo')::date + 1)::text)) where key = 'email_campaigns';
  select count(*) into n from claim_campaign('term2_2027', 80); assert n = 0, 'nothing before the day';
  update app_settings set value = jsonb_build_array(
    jsonb_build_object('kind', 'term2_2027', 'status', 'scheduled', 'send_on', (now() at time zone 'Africa/Cairo')::date::text),
    jsonb_build_object('kind', 'review_t1_2027', 'status', 'scheduled', 'send_on', (now() at time zone 'Africa/Cairo')::date::text),
    jsonb_build_object('kind', 'summer_2027', 'status', 'draft', 'send_on', (now() at time zone 'Africa/Cairo')::date::text)) where key = 'email_campaigns';
  create temp table got as select * from claim_campaign('term2_2027', 80);
  assert (select array_agg(email order by email) from got) = array['new@x.com', 'old@x.com'], 'who gets it';
  assert (select free_until from got where email = 'new@x.com') is null, 'running week is not extended';
  select free_until into r from got where email = 'old@x.com';
  assert r.free_until > now() + interval '7 days' and r.free_until < now() + interval '8 days 1 hour', 'a new week';
  assert document_access(old, doc, 'lesson', 0, 0) = 'trial', 'opened';
  select count(*) into n from claim_campaign('term2_2027', 80); assert n = 0, 'once only';
  update email_log set status = 'failed' where user_id = old;
  select count(*) into n from claim_campaign('term2_2027', 80) c where c.email = 'old@x.com' and c.free_until is not null; assert n = 1, 'failed is retried';
  update trial_extensions set until = now() - interval '1 second';
  assert document_access(old, doc, 'lesson', 0, 0) = 'locked', 'closes again';
  -- review: not to someone with an open term subject, and no free week
  update subjects set paid_until = now() + interval '30 days', access_plan = 'term' where user_id = old;
  create temp table rev as select * from claim_campaign('review_t1_2027', 80);
  assert (select array_agg(email) from rev) = array['new@x.com'], 'review skips open term subjects';
  assert (select bool_and(free_until is null) from rev), 'review gives no free week';
  select count(*) into n from claim_campaign('summer_2027', 80); assert n = 0, 'summer is still a draft';
  -- the dashboard list: who got what, admins only
  assert (select count(*) from email_log_list() where kind = 'review_t1_2027' and email = 'new@x.com' and status = 'sending') = 1, 'log shows the review email';
  assert not has_function_privilege('authenticated', 'public.email_log_list(int)', 'execute'), 'students cannot read the log';
  assert not has_table_privilege('authenticated', 'public.trial_extensions', 'insert'), 'student cannot extend';
  assert not has_function_privilege('authenticated', 'public.claim_campaign(text, int)', 'execute'), 'student cannot claim';
  assert not has_function_privilege('authenticated', 'public.trial_until(uuid)', 'execute'), 'only own date';
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a5', true);
end $$;
rollback;
\echo 'campaigns: ok'
