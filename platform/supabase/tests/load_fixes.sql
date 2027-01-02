-- On a throwaway database with all migrations: who can read an exam date is the same as before 0048.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); s uuid; crs uuid;
begin
  insert into auth.users (id, email, email_confirmed_at) values (a, 'la@x.com', now()), (b, 'lb@x.com', now()), (c, 'lc@x.com', now());
  insert into public.active_sessions (user_id, session_id) values (a, a), (b, b), (c, c);
  insert into public.subjects (user_id, name) values (a, 'Mine') returning id into s;
  insert into public.courses (owner_id, name, university, faculty) values (b, 'Course', 'Sohag', 'CS') returning id into crs;
  insert into public.course_members (course_id, user_id, subject_id) values (crs, a, s);
  insert into public.assessments (user_id, subject_id, kind, title, due_date) values (a, s, 'final', 'Own', current_date + 3);
  insert into public.assessments (user_id, course_id, kind, title, due_date) values (b, crs, 'final', 'Doctor', current_date + 4);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'session_id', a)::text, true);
  assert (select count(*) from public.assessments) = 2, 'a student sees his own and his course''s';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'session_id', b)::text, true);
  assert (select string_agg(title, ',') from public.assessments) = 'Doctor', 'the doctor sees only the course''s';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated', 'session_id', c)::text, true);
  assert (select count(*) from public.assessments) = 0, 'a stranger sees nothing';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'session_id', c)::text, true);
  assert (select count(*) from public.assessments) = 0, 'an old session sees nothing';
  reset role;
end $$;
rollback;
