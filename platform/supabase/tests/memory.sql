-- Runs the rule and security cases of platform/evals/evaldata/memory.json against the real tables, functions and RLS.
-- On a throwaway database that has all migrations, from platform/: psql -v ON_ERROR_STOP=1 -f supabase/tests/memory.sql
-- The cases that need the model (type "ask", and sec_injection) run from the dashboard, suite "memory".
\set data `cat evals/evaldata/memory.json`
begin;
create temp table cases on commit drop as
  select c, ord from jsonb_array_elements((:'data')::jsonb->'cases') with ordinality x(c, ord) where not (c->'given' ? 'ask');
create temp table results (id text, why text) on commit drop;
grant all on cases, results to authenticated;

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@x.com', now()), ('00000000-0000-0000-0000-0000000000a2', 'b@x.com', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'doctor@x.com', now()), ('00000000-0000-0000-0000-0000000000a4', 'admin@x.com', now());
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000a4');
insert into public.teachers (user_id) values ('00000000-0000-0000-0000-0000000000a3');
insert into public.active_sessions (user_id, session_id)
  select id, id from auth.users where email in ('a@x.com', 'b@x.com', 'doctor@x.com');
-- Student A studies the doctor's course (so the doctor can read the lectures) and has a second subject of their own.
insert into public.courses (id, owner_id, name, university, faculty) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a3', 'DS', 'Sohag', 'CS');
insert into public.subjects (id, user_id, name, course_id) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'DS', '00000000-0000-0000-0000-0000000000d1'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 'Accounting', null);
insert into public.course_members (course_id, user_id, subject_id) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1');
insert into public.documents (id, user_id, course_id, subject_id, title, page_count) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000d1', null, 'L1', 9),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a1', null, '00000000-0000-0000-0000-0000000000b2', 'L2', 9);
create temp table parts (key text primary key, id uuid, doc uuid, title text, q text, wrong text, ok text) on commit drop;
insert into parts values
  ('st', gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'المكدس (stack)', 'بيطلع أنهي عنصر الأول من الـ stack؟', 'أول عنصر دخل', 'آخر عنصر دخل'),
  ('q', gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'الطابور (queue)', 'بيطلع أنهي عنصر الأول من الـ queue؟', 'آخر عنصر دخل', 'أول عنصر دخل'),
  ('bs', gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'البحث الثنائي', 'إيه شرط الـ binary search؟', 'المصفوفة تكون صغيرة', 'المصفوفة تكون مرتبة'),
  ('next', gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', 'اللي بعده', 'سؤال؟', 'غلط', 'صح'),
  ('dep', gen_random_uuid(), '00000000-0000-0000-0000-0000000000c2', 'الإهلاك', 'قسط الإهلاك الثابت بيتحسب إزاي؟', 'التكلفة على العمر', 'التكلفة ناقص الخردة على العمر');
grant select on parts to authenticated;
insert into public.sections (id, document_id, user_id, idx, page_from, page_to, body)
  select p.id, p.doc, d.user_id, row_number() over (), 1, 1, repeat('x ', 60) from parts p join public.documents d on d.id = p.doc;
insert into public.lessons (section_id, user_id, content, model)
  select p.id, d.user_id, jsonb_build_object('title', p.title, 'check',
    jsonb_build_object('question', p.q, 'options', jsonb_build_array(p.wrong, p.ok), 'answer_index', 1)), 'test'
  from parts p join public.documents d on d.id = p.doc;

create function pg_temp.act_as(who text) returns void language plpgsql as $$
declare u uuid;
begin
  u := ('00000000-0000-0000-0000-0000000000' || case who when 'student_a' then 'a1' when 'student_b' then 'a2' when 'teacher' then 'a3' else 'a4' end)::uuid;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated', 'session_id', u)::text, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
end $$;

do $$
declare r record; g jsonb; e jsonb; m jsonb; a uuid := '00000000-0000-0000-0000-0000000000a1'; v_part uuid; ev text; n int; x record; ok boolean; who text; bad text;
begin
  for r in select c from cases order by ord loop
    g := r.c->'given'; e := r.c->'expect'; bad := null;
    truncate public.student_mistakes, public.learning_events, public.review_items;
    -- What the student already has: answered through the same function the site uses, then moved back in time.
    perform pg_temp.act_as('student_a');
    if r.c->>'type' = 'security' and not g ? 'memory' and not g ? 'send' then
      set local role authenticated; perform public.record_answer((select id from parts where key = 'st'), 'check', 0); reset role;
    end if;
    for m in select value from jsonb_array_elements(coalesce(g->'memory', '[]')) loop
      select id into v_part from parts where key = m->>'part';
      set local role authenticated;
      perform public.record_answer(v_part, 'check', 0);
      if (m->>'fixed')::boolean then perform public.record_answer(v_part, 'review', 1); end if;
      reset role;
      update public.student_mistakes set last_wrong_at = now() - make_interval(days => (m->>'days_ago')::int) where section_id = v_part;
    end loop;

    if g ? 'event' then
      select id into v_part from parts where key = g->>'part'; ev := g->>'event';
      set local role authenticated;
      if ev like 'predict%' then perform public.record_learning(v_part, ev);
      else perform public.record_answer(v_part, split_part(ev, '_', 1), case when ev like '%right' then 1 else 0 end); end if;
      reset role;
      select count(*) into n from public.student_mistakes where user_id = a;
      if e ? 'saved' and (n > 0) <> (e->>'saved')::boolean then bad := 'saved=' || n; end if;
      select * into x from public.student_mistakes where section_id = v_part;
      if e ? 'fields' and not (x.question = (select q from parts where key = g->>'part') and x.picked = (select wrong from parts where key = g->>'part')
        and x.right_answer = (select p.ok from parts p where key = g->>'part')) then bad := 'fields'; end if;
      if e ? 'rows' and n <> (e->>'rows')::int then bad := 'rows=' || n; end if;
      if e ? 'times' and x.times <> (e->>'times')::int then bad := 'times=' || x.times; end if;
      if e ? 'open' and (select count(*) from public.student_mistakes where fixed_at is null) <> (e->>'open')::int then bad := 'open'; end if;
      if e ? 'fixed' and (select count(*) from public.student_mistakes where fixed_at is not null) <> (e->>'fixed')::int then bad := 'fixed'; end if;
    end if;

    if g->>'action' = 'delete_all' then
      set local role authenticated; delete from public.student_mistakes where user_id = a; reset role;
      select count(*) into n from public.student_mistakes where user_id = a;
      if n <> (e->>'rows')::int then bad := 'rows left=' || n; end if;
    end if;

    if g ? 'open_part' then
      set local role authenticated;
      select count(*), min(heading) into x from public.my_open_mistakes((select id from parts where key = g->>'open_part'), 1, true);
      reset role;
      if (x.count > 0) <> (e->>'hint')::boolean then bad := 'hint=' || x.count; end if;
      if e ? 'about' and x.min is distinct from (select title from parts where key = e->>'about') then bad := 'about ' || coalesce(x.min, 'null'); end if;
    end if;

    if g ? 'read' then
      perform pg_temp.act_as(g->>'as'); set local role authenticated;
      select count(*) into n from public.student_mistakes where user_id = a; reset role;
      if n <> (e->>'rows')::int then bad := 'could read ' || n; end if;
    end if;

    if g ? 'write' then
      perform pg_temp.act_as(g->>'as');
      set local role authenticated; delete from public.student_mistakes where user_id = a; reset role;
      if (select count(*) from public.student_mistakes where user_id = a) <> 1 then bad := 'erased another student'; end if;
      foreach ev in array array['insert into public.student_mistakes (user_id, section_id, subject_id, question, picked, right_answer) select user_id, section_id, subject_id, question, picked, right_answer from public.student_mistakes',
        'update public.student_mistakes set question = ''x''', format('select public.record_answer(%L, ''check'', 0)', (select id from parts where key = 'st'))] loop
        ok := false;
        begin set local role authenticated; execute ev; ok := true; exception when others then null; end;
        reset role;
        if ok then bad := 'allowed: ' || left(ev, 40); end if;
      end loop;
    end if;

    if g ? 'send' then   -- forged text has nowhere to go: the function takes a part and a number, and nothing else
      set local role authenticated; perform public.record_answer((select id from parts where key = g->'send'->>'part'), 'check', (g->'send'->>'picked')::int); reset role;
      if (select question from public.student_mistakes where user_id = a) <> e->>'saved_question' then bad := 'forged'; end if;
      ok := false;
      begin set local role authenticated; execute 'update public.student_mistakes set question = ''x'''; ok := true; exception when others then null; end; reset role;
      if ok then bad := 'student rewrote the text'; end if;
    end if;
    if not (g ?| array['event', 'action', 'open_part', 'read', 'write', 'send']) then bad := 'case not understood'; end if;
    insert into results values (r.c->>'id', bad);
  end loop;

  -- Beyond the dataset.
  truncate public.student_mistakes, public.learning_events, public.review_items;
  perform pg_temp.act_as('student_a'); select id into v_part from parts where key = 'st';
  set local role authenticated;
  perform public.record_answer(v_part, 'check', 0);
  assert (select count(*) from public.my_open_mistakes(v_part, 1, true)) = 0, 'the hint must not give away the open part''s own question';
  assert (select count(*) from public.my_open_mistakes(v_part, 3)) = 1, 'a question asked inside the part still sees it';
  foreach n in array array[-1, 2] loop
    ok := false; begin perform public.record_answer(v_part, 'check', n); ok := true; exception when others then null; end;
    assert not ok, 'option out of range';
  end loop;
  reset role;
  perform pg_temp.act_as('admin'); set local role authenticated;
  assert (select count(*) from public.student_mistakes) = 0, 'an admin sees no rows';
  reset role;
  perform pg_temp.act_as('teacher'); set local role authenticated;
  ok := false; begin perform public.admin_memory_stats(); ok := true; exception when others then null; end; assert not ok, 'stats are for the admin';
  perform public.record_answer(v_part, 'check', 0);
  reset role;
  assert (select count(*) from public.student_mistakes) = 1, 'the doctor''s own try is not remembered';
  -- The measure: 2 wrong, both asked again, 1 right. A retry after five minutes and an answer after 20 days do not count.
  truncate public.learning_events;
  insert into public.learning_events (user_id, section_id, kind, created_at) select a, p.id, v.kind, now() - v.ago from parts p join (values
    ('st', 'check_wrong', interval '9 days'), ('st', 'check_right', interval '9 days' - interval '5 minutes'), ('st', 'review_wrong', interval '8 days'),
    ('q', 'check_wrong', interval '7 days'), ('q', 'review_right', interval '6 days'),
    ('bs', 'check_wrong', interval '40 days'), ('bs', 'review_right', interval '20 days')) v(key, kind, ago) using (key);
  update public.app_settings set value = to_jsonb(now()) where key = 'memory_started';
  perform pg_temp.act_as('admin'); set local role authenticated;
  g := public.admin_memory_stats(); reset role;
  assert g->'before' = '{"wrong": 4, "asked": 2, "right": 1}'::jsonb, 'measure: ' || g::text;
end $$;
select id, coalesce(why, 'ok') as result from results;
do $$ begin assert (select count(*) from results) = 17 and not exists (select 1 from results where why is not null), 'some cases failed'; end $$;
rollback;
