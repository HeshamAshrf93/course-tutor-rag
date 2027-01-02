-- Students see what the paper was like and where it is, before they practise on it.
-- Only our own descriptions are shown: a paper another student typed in stays behind "practise", as before.
drop function if exists public.bank_exams(uuid);
create function public.bank_exams(p_subject uuid) returns table (id uuid, university text, subject_name text, year int, title text, same_university boolean, about text)
language sql stable security definer set search_path = public as $$
  select b.id, b.university, b.subject_name, b.year, b.title, b.university = p.university,
    case when b.body like 'وصف الامتحان (%' then b.body end
  from public.subjects s
  join public.profiles p on p.id = auth.uid()
  join public.exam_bank b on public.subject_canon(b.subject_key) = public.subject_canon(public.norm_subject(s.name)) and b.status = 'approved'
  where s.id = p_subject and s.user_id = auth.uid() and public.is_active_session()
  order by (b.university = p.university) desc, b.year desc nulls last, b.created_at desc
  limit 40
$$;
revoke all on function public.bank_exams(uuid) from public, anon;
grant execute on function public.bank_exams(uuid) to authenticated;
