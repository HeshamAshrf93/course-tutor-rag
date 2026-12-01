-- Free trial = full access for the first 7 days after the student's account is created (instead of 3 lessons / 5 questions).
-- Same signature as before so the deployed Edge Functions keep working; p_free_* are now ignored.
-- Daily limits (bump_usage) still apply during the trial.
create or replace function public.document_access(p_user uuid, p_document uuid, p_kind text, p_free_lessons int, p_free_questions int)
returns text language plpgsql stable security definer set search_path = public, auth as $$
declare v_paid timestamptz; v_joined timestamptz;
begin
  select s.paid_until into v_paid
  from public.documents d join public.subjects s on s.id = d.subject_id
  where d.id = p_document and d.user_id = p_user and s.user_id = p_user;
  if not found then return 'locked'; end if;
  if v_paid is not null and v_paid > now() then return 'paid'; end if;
  select u.created_at into v_joined from auth.users u where u.id = p_user;
  if v_joined is not null and now() < v_joined + interval '7 days' then return 'trial'; end if;
  return 'locked';
end $$;
revoke all on function public.document_access(uuid, uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.document_access(uuid, uuid, text, int, int) to service_role;
