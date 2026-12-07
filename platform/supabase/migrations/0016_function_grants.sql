-- Hardening from the Supabase security advisor (7 Dec 2026).
-- Trigger functions run when the trigger fires, whatever the caller's EXECUTE rights, so nobody needs to call them directly.
revoke execute on function public.limit_documents() from public, anon, authenticated;
revoke execute on function public.limit_subjects() from public, anon, authenticated;
-- Used by the assessments RLS policy for signed-in students only; visitors who aren't signed in never need it.
revoke execute on function public.can_read_assessment(public.assessments) from public, anon;
grant execute on function public.can_read_assessment(public.assessments) to authenticated;
