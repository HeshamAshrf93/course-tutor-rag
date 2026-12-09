-- 0013: discounts. (1) Personal discounts the admin gives to people he chooses, (2) a fixed discount for sharing
-- Mo3ed's video post (the student uploads a screenshot, the admin approves). Prices are always computed on the server.

create table public.discounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('personal', 'share')),
  amount int not null check (amount between 1 and 100000),          -- EGP off the subject price
  note text not null default '' check (char_length(note) <= 200),
  status text not null default 'available' check (status in ('available', 'reserved', 'used', 'revoked')),
  request_id uuid references public.payment_requests(id) on delete set null,   -- the payment it is reserved for / used on
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index on public.discounts (user_id, status);

create table public.share_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  screenshot_path text not null check (char_length(screenshot_path) <= 200),
  post_url text not null default '' check (char_length(post_url) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
-- One share discount per student (a rejected claim can be sent again).
create unique index share_claim_once on public.share_claims (user_id) where status in ('pending', 'approved');

alter table public.payment_requests add column if not exists original_amount int;
alter table public.payment_requests drop constraint if exists payment_requests_amount_check;
alter table public.payment_requests add constraint payment_requests_amount_check check (amount >= 0);

alter table public.discounts enable row level security;
alter table public.share_claims enable row level security;
create policy "own discounts read" on public.discounts for select using (user_id = auth.uid() and (select public.is_active_session()));
create policy "own share claims read" on public.share_claims for select using (user_id = auth.uid() and (select public.is_active_session()));
revoke all on public.discounts, public.share_claims from anon, authenticated;
grant select on public.discounts, public.share_claims to authenticated;      -- writes happen only in the pay function
grant all on public.discounts, public.share_claims to service_role;

-- Screenshots of shared posts: private bucket, each student writes only in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shares', 'shares', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "shares insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'shares' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "shares read own" on storage.objects for select to authenticated
  using (bucket_id = 'shares' and (storage.foldername(name))[1] = auth.uid()::text);

-- Admin helpers (pay function only): look up a student by email and back.
create or replace function public.user_id_by_email(p_email text) returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1;
$$;
create or replace function public.email_by_user_id(p_user uuid) returns text
language sql stable security definer set search_path = public, auth as $$
  select email from auth.users where id = p_user;
$$;
revoke all on function public.user_id_by_email(text), public.email_by_user_id(uuid) from public, anon, authenticated;
grant execute on function public.user_id_by_email(text), public.email_by_user_id(uuid) to service_role;
