-- 0023: the admin's student search shows the university, faculty and year, how they signed up, and whether they
-- finished their profile (a Google sign-in fills the profile on the first screen).
create or replace function public.admin_student(p_email text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare u record; p record;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select id, email, created_at, raw_app_meta_data into u from auth.users where lower(email) = lower(trim(p_email));
  if not found then return null; end if;
  select full_name, university, faculty, study_year into p from public.profiles where id = u.id;
  return jsonb_build_object(
    'id', u.id, 'email', u.email, 'created_at', u.created_at,
    'provider', coalesce(u.raw_app_meta_data->>'provider', 'email'),
    'name', p.full_name, 'university', p.university, 'faculty', p.faculty, 'study_year', p.study_year,
    'profile_done', p.full_name is not null,
    'teacher', exists (select 1 from public.teachers where user_id = u.id),
    'blocked', (select blocked_reason from public.account_origins where user_id = u.id),
    'session_at', (select updated_at from public.active_sessions where user_id = u.id),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('id', device_id, 'agent', user_agent, 'last', last_seen) order by last_seen desc)
                         from public.user_devices where user_id = u.id), '[]'::jsonb));
end $$;
revoke all on function public.admin_student(text) from public, anon;
grant execute on function public.admin_student(text) to authenticated;
