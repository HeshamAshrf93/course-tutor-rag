-- Checks for 0037. Run on a throwaway database that has all migrations: psql -v ON_ERROR_STOP=1 -f term2_campaign.sql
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
  assert (select (value->>'grace_days')::int from app_settings where key = 'term_ends') = 30, 'grace';
  assert (select value->'ends' from app_settings where key = 'term_ends') = '["02-29", "07-15"]'::jsonb, 'term ends';
  assert document_access(old, doc, 'lesson', 0, 0) = 'locked', 'locked before';
  select count(*) into n from claim_term_campaign(80); assert n = 0, 'draft sends nothing';
  update app_settings set value = value || jsonb_build_object('status', 'scheduled', 'send_on', ((now() at time zone 'Africa/Cairo')::date + 1)::text) where key = 'email_campaign';
  select count(*) into n from claim_term_campaign(80); assert n = 0, 'nothing before the day';
  update app_settings set value = value || jsonb_build_object('send_on', (now() at time zone 'Africa/Cairo')::date::text) where key = 'email_campaign';
  create temp table got as select * from claim_term_campaign(80);
  assert (select array_agg(email order by email) from got) = array['new@x.com', 'old@x.com'], 'who gets it';
  assert (select free_until from got where email = 'new@x.com') is null, 'running week is not extended';
  select free_until into r from got where email = 'old@x.com';
  assert r.free_until > now() + interval '7 days' and r.free_until < now() + interval '8 days 1 hour', 'a new week';
  assert document_access(old, doc, 'lesson', 0, 0) = 'trial', 'opened';
  select count(*) into n from claim_term_campaign(80); assert n = 0, 'once only';
  update email_log set status = 'failed' where user_id = old;
  select count(*) into n from claim_term_campaign(80) c where c.email = 'old@x.com' and c.free_until is not null; assert n = 1, 'failed is retried';
  update trial_extensions set until = now() - interval '1 second';
  assert document_access(old, doc, 'lesson', 0, 0) = 'locked', 'closes again';
  assert not has_table_privilege('authenticated', 'public.trial_extensions', 'insert'), 'student cannot extend';
  assert not has_function_privilege('authenticated', 'public.claim_term_campaign(int)', 'execute'), 'student cannot claim';
  assert not has_function_privilege('authenticated', 'public.trial_until(uuid)', 'execute'), 'only own date';
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a5', true);
end $$;
rollback;
\echo 'term2_campaign: ok'
