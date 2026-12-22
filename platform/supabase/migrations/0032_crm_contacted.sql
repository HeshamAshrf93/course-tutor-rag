-- 0032: the CRM shows when each student was last contacted on WhatsApp from the dashboard.
-- The send list writes a note that starts with 'واتساب:' each time a chat is opened; this only reads those notes.
create or replace function public.admin_crm() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(r order by r.created_at desc) from (
    select x.*,
      case
        when x.paid > 0 then 'paid'
        when x.ever_paid then 'expired'
        when now() >= x.created_at + interval '7 days' then 'trial_over'
        when x.docs = 0 and x.parts = 0 then 'new'
        when x.created_at + interval '7 days' - now() < interval '2 days' then 'trial_ending'
        else 'trial'
      end as stage
    from (
      select u.id, u.email, u.created_at, u.created_at + interval '7 days' as trial_ends,
             p.full_name as name, p.university, p.faculty, p.study_year,
             (select count(*) from public.subjects s where s.user_id = u.id and s.paid_until > now()) as paid,
             exists (select 1 from public.subjects s where s.user_id = u.id and s.paid_until is not null) as ever_paid,
             (select count(*) from public.documents d where d.user_id = u.id) as docs,
             (select count(distinct e.section_id) from public.learning_events e where e.user_id = u.id) as parts,
             (select count(*) from public.questions q where q.user_id = u.id) as questions,
             greatest(u.last_sign_in_at, (select last_seen from public.user_presence pr where pr.user_id = u.id),
                      (select max(e.created_at) from public.learning_events e where e.user_id = u.id)) as last_seen,
             coalesce(c.phone, p.phone, (select r.sender from public.payment_requests r where r.user_id = u.id and r.sender ~ '^[0-9+ ]{8,}$'
                                order by r.created_at desc limit 1)) as phone,
             coalesce(c.tags, '{}') as tags, c.follow_up_at, c.follow_up_note,
             (select count(*) from public.crm_notes n where n.user_id = u.id) as notes,
             (select max(n.created_at) from public.crm_notes n where n.user_id = u.id and n.body like 'واتساب:%') as contacted_at
      from auth.users u
      left join public.profiles p on p.id = u.id
      left join public.crm_students c on c.user_id = u.id
      order by u.created_at desc limit 3000
    ) x
  ) r), '[]'::jsonb);
end $$;

revoke all on function public.admin_crm() from public, anon;
