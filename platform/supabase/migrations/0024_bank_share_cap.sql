-- 0024: a student can't flood the past-exams bank: at most 30 of their shares wait for review at once.
create or replace function public.share_exam(p_exam uuid, p_year int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e record; uni text;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'not_allowed'; end if;
  select x.title, x.body, s.name into e from public.exams x join public.subjects s on s.id = x.subject_id
   where x.id = p_exam and x.user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  if (select count(*) from public.exam_bank where shared_by = auth.uid() and status = 'pending') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;
  select university into uni from public.profiles where id = auth.uid();
  if exists (select 1 from public.exam_bank where shared_by = auth.uid() and md5(body) = md5(e.body)) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  insert into public.exam_bank (shared_by, university, subject_name, subject_key, year, title, body)
  values (auth.uid(), coalesce(uni, '—'), e.name, public.norm_subject(e.name),
          case when p_year between 2000 and 2100 then p_year end, e.title, e.body);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.share_exam(uuid, int) from public, anon;
grant execute on function public.share_exam(uuid, int) to authenticated;
