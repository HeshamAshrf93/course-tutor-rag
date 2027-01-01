-- 0045: the quality tests can run on the paid model before students get it. A trial run says nothing about what students
-- are using now, so it never opens or closes a feature.
alter table public.eval_runs add column if not exists engine text not null default 'live' check (engine in ('live', 'trial'));
create or replace function public.slide_ready() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or coalesce((select passed from public.eval_runs
    where suite = 'slide' and engine = 'live' and status = 'done' and metrics->>'errors' = '0' order by created_at desc limit 1), false) $$;
revoke all on function public.slide_ready() from public, anon;
grant execute on function public.slide_ready() to authenticated;
