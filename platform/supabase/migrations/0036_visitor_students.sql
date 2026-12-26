-- 0036 (Hesham, 27 Dec 2026): behind the visitor numbers, the admin sees which signed-up students came and on which days.
-- Visitors without an account stay anonymous: nothing about who they are is ever stored, so there is nothing to show.
create or replace function public.admin_visit_students(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  first_day date;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  first_day := case p_key when 'visitors_today' then today when 'visitors_7d' then today - 6 end;
  if first_day is null then raise exception 'bad_key'; end if;
  return coalesce((select jsonb_agg(x order by x.days->>0 desc, x.email) from (
    select p.full_name as name, u.email, p.university, jsonb_agg(a.day order by a.day desc) as days
    from public.daily_active a join auth.users u on u.id = a.user_id left join public.profiles p on p.id = u.id
    where a.day >= first_day
    group by u.id, u.email, p.full_name, p.university
    limit 500) x), '[]'::jsonb);
end $$;
revoke all on function public.admin_visit_students(text) from public, anon;
grant execute on function public.admin_visit_students(text) to authenticated;
