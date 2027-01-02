-- On a throwaway database with all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/exam_bank.sql
begin;
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000000e1', 'e@x.com', now());
insert into public.active_sessions (user_id, session_id) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1');
insert into public.profiles (id, full_name, university, faculty, study_year) values ('00000000-0000-0000-0000-0000000000e1', 'Test', 'جامعة طنطا', 'حاسبات ومعلومات', 2) on conflict (id) do update set university = excluded.university;
insert into public.subjects (id, user_id, name) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', 'نظم التشغيل'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e1', 'Biology'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000e1', 'المعالجات الدقيقة'),
  ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000e1', 'OOP');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000000e1"}', true);
do $$
declare f uuid := '00000000-0000-0000-0000-0000000000f1'; b uuid; ok boolean := false;
begin
  assert (select count(*) from public.exam_bank where status = 'pending') = 59, 'all wait for approval';
  set local role authenticated;
  assert (select count(*) from public.bank_exams(f)) = 0, 'nothing shows before approval';
  reset role; update public.exam_bank set status = 'approved'; set local role authenticated;
  assert (select count(*) from public.bank_exams(f)) = 4, 'an Arabic subject name finds the English exams';
  assert (select same_university from public.bank_exams(f) limit 1), 'own university first';
  assert (select count(*) from public.bank_exams('00000000-0000-0000-0000-0000000000f2')) = 0, 'another subject finds nothing';
  assert (select count(*) from public.bank_exams('00000000-0000-0000-0000-0000000000f3')) = 11, 'Sohag microprocessors by the Arabic name';
  assert (select count(*) from public.bank_exams('00000000-0000-0000-0000-0000000000f4')) = 4, 'Sohag OOP by its short name';
  assert (select bool_and(about ~ 'https://[^[:space:]]+$') from public.bank_exams(f)), 'our descriptions show with their link';
  select id into b from public.bank_exams(f) limit 1;
  assert public.take_bank_exam(b, f) is not null, 'can use it';
  begin perform public.take_bank_exam(b, '00000000-0000-0000-0000-0000000000f2'); ok := true; exception when others then null; end;
  assert not ok, 'not in an unrelated subject';
  reset role; update public.exam_bank set body = 'text typed by a student'; set local role authenticated;
  assert (select count(about) from public.bank_exams(f)) = 0, 'a typed paper stays behind practise';
  reset role;
end $$;
rollback;
