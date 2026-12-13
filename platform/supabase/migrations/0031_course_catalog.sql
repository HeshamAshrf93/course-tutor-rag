-- 0031: ready-made subjects (course catalog).
-- The admin publishes a course (lectures uploaded once) to the catalog, tagged with university, faculty and
-- study year. Students see the catalog sorted by how well it matches their profile and join with one tap, no
-- code and no upload. Joining reuses the course membership flow, so trial and payment work exactly as before.

alter table public.courses add column if not exists study_year smallint check (study_year between 1 and 7);
alter table public.courses add column if not exists catalog boolean not null default false;
create index if not exists courses_catalog_idx on public.courses (catalog) where catalog and active;

-- Only an admin can put a course in the catalog (an owner can still edit everything else).
create or replace function public.courses_catalog_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.catalog and (tg_op = 'INSERT' or not old.catalog) and not public.is_admin() then
    raise exception 'forbidden';
  end if;
  return new;
end $$;

drop trigger if exists courses_catalog_guard on public.courses;
create trigger courses_catalog_guard before insert or update of catalog on public.courses
  for each row execute function public.courses_catalog_guard();

create or replace function public.admin_set_course_catalog(p_course uuid, p_on boolean, p_year smallint default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_year is not null and (p_year < 1 or p_year > 7) then raise exception 'bad_year'; end if;
  update public.courses set catalog = p_on, study_year = coalesce(p_year, study_year) where id = p_course;
  if not found then raise exception 'not_found'; end if;
end $$;

-- The signed-in student's catalog: every published course, best match first
-- (same university + faculty + year, then same university + faculty, then same university, then the rest).
create or replace function public.catalog_courses() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p record;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'unauthorized'; end if;
  select lower(trim(university)) as u, lower(trim(faculty)) as f, study_year as y into p
    from public.profiles where id = auth.uid();
  return coalesce((
    select jsonb_agg(x order by x->>'score' desc, x->>'name') from (
      select jsonb_build_object(
        'id', c.id, 'name', c.name, 'university', c.university, 'faculty', c.faculty, 'study_year', c.study_year,
        'lectures', (select count(*) from public.documents d where d.course_id = c.id),
        'subject_id', (select m.subject_id from public.course_members m where m.course_id = c.id and m.user_id = auth.uid()),
        'score', (case when lower(trim(c.university)) = p.u then 4 else 0 end)
               + (case when lower(trim(c.faculty)) = p.f then 2 else 0 end)
               + (case when c.study_year = p.y then 1 else 0 end)
      ) as x
      from public.courses c
      where c.catalog and c.active
      limit 200
    ) q), '[]'::jsonb);
end $$;

-- One-tap join for a published course. Same result as join_course: the student's own subject linked to the course.
create or replace function public.join_catalog_course(p_course uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare c record; v_subject uuid;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'unauthorized'; end if;
  select * into c from public.courses where id = p_course and catalog and active;
  if not found then raise exception 'not_found'; end if;
  select subject_id into v_subject from public.course_members where course_id = c.id and user_id = auth.uid();
  if found then return v_subject; end if;
  insert into public.subjects (user_id, name, course_id) values (auth.uid(), c.name, c.id) returning id into v_subject;
  insert into public.course_members (course_id, user_id, subject_id) values (c.id, auth.uid(), v_subject);
  return v_subject;
end $$;

revoke all on function public.catalog_courses() from public, anon;
revoke all on function public.join_catalog_course(uuid) from public, anon;
revoke all on function public.admin_set_course_catalog(uuid, boolean, smallint) from public, anon;
grant execute on function public.catalog_courses() to authenticated;
grant execute on function public.join_catalog_course(uuid) to authenticated;
grant execute on function public.admin_set_course_catalog(uuid, boolean, smallint) to authenticated;
