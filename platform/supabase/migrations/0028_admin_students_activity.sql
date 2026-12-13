-- 0028: the admin's student list also shows activity: subjects added, lectures uploaded, lecture parts studied,
-- questions asked, and when the student was last seen. Same function as 0026, more columns.
create or replace function public.admin_students(p_q text default '', p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare q text := '%' || lower(trim(coalesce(p_q, ''))) || '%'; lim int := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return (
    with base as (
      select u.id, u.email, u.created_at, u.last_sign_in_at, coalesce(u.raw_app_meta_data->>'provider', 'email') as provider,
             p.full_name, p.university, p.faculty, p.study_year
      from auth.users u left join public.profiles p on p.id = u.id
      where lower(coalesce(u.email, '')) like q or lower(coalesce(p.full_name, '')) like q
         or lower(coalesce(p.university, '')) like q or lower(coalesce(p.faculty, '')) like q
    )
    select jsonb_build_object(
      'total', (select count(*) from base),
      'rows', coalesce((select jsonb_agg(r order by r.created_at desc) from (
        select b.id, b.email, b.created_at, b.provider, b.full_name as name, b.university, b.faculty, b.study_year,
               (select count(*) from public.subjects s where s.user_id = b.id and s.paid_until > now()) as paid,
               (select count(*) from public.subjects s where s.user_id = b.id) as subjects,
               (select count(*) from public.documents d where d.user_id = b.id) as docs,
               (select count(distinct e.section_id) from public.learning_events e where e.user_id = b.id) as parts,
               (select count(*) from public.questions q where q.user_id = b.id) as questions,
               greatest(b.last_sign_in_at, (select last_seen from public.user_presence pr where pr.user_id = b.id),
                        (select max(e.created_at) from public.learning_events e where e.user_id = b.id)) as last_seen
        from base b order by b.created_at desc limit lim offset greatest(coalesce(p_offset, 0), 0)) r), '[]'::jsonb))
  );
end $$;
revoke all on function public.admin_students(text, int, int) from public, anon;
grant execute on function public.admin_students(text, int, int) to authenticated;
