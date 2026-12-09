-- 0021: two ways to open a subject (Hesham, 9 Dec 2026).
--   term   = 600 EGP, open until the end of the current term (fixed dates, same for everyone)
--   summer = 350 EGP, open 5 weeks from approval
-- Prices live in the pay function; the term end dates live here so the admin can change them from the dashboard.

alter table public.payment_requests add column if not exists plan text not null default 'term';
alter table public.payment_requests drop constraint if exists payment_requests_plan;
alter table public.payment_requests add constraint payment_requests_plan check (plan in ('term', 'summer'));

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;   -- server only (pay function)
grant select, insert, update, delete on public.app_settings to service_role;

-- Term ends as month-day (Cairo), repeating every year: term 1 closes end of February, term 2 closes end of September
-- (after the resit exams). grace_days: a student who pays close to a term end keeps access at least this long.
insert into public.app_settings (key, value) values
  ('term_ends', '{"ends": ["02-29", "09-30"], "grace_days": 21}'::jsonb)
on conflict (key) do nothing;
