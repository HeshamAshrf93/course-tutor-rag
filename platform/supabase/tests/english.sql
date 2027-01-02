-- On a throwaway database with all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/english.sql
begin;
do $$
declare u uuid := '00000000-0000-0000-0000-0000000000a1'; s uuid; d uuid; c uuid; x jsonb; ok boolean := false;
begin
  insert into auth.users (id, email, email_confirmed_at) values (u, 'en@x.com', now());
  insert into public.subjects (user_id, name) values (u, 'Data') returning id into s;
  insert into public.documents (user_id, subject_id, title, page_count) values (u, s, 'L1', 3) returning id into d;
  insert into public.sections (user_id, document_id, idx, page_from, page_to, body) values (u, d, 0, 1, 1, 'body') returning id into c;
  insert into public.lessons (section_id, user_id, content, model) values (c, u, '{"v":5,"steps":[{"say":"a"},{"say":"b","example":"e"}]}', 'm');
  perform public.save_step_english(c, 1, 'b', '{"say":"B","example":"E"}');
  perform public.save_step_english(c, 0, 'changed meanwhile', '{"say":"old"}');
  perform public.save_step_english(c, 9, 'b', '{"say":"none"}');
  select content into x from public.lessons where section_id = c;
  assert x = '{"v":5,"steps":[{"say":"a"},{"say":"b","example":"e","say_en":{"say":"B","example":"E"}}]}'::jsonb, 'only the matching step changed: ' || x::text;
  set local role authenticated;
  begin perform public.save_step_english(c, 1, 'b', '{"say":"hacked"}'); ok := true; exception when insufficient_privilege then null; end;
  assert not ok, 'students cannot write it';
  assert public.english_ready() = false, 'closed before its test passes';
  reset role;
  insert into public.eval_runs (suite, status, total, done, passed, metrics) values ('english', 'done', 1, 1, true, '{"errors":0}');
  set local role authenticated; assert public.english_ready(), 'open after it passes'; reset role;
end $$;
rollback;
