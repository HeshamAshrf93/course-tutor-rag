-- AI fraud checks for payment receipts and share-discount screenshots (Hesham, 7 Dec 2026).
-- The checker only scores and explains; approving or rejecting stays with the admin.
create table if not exists public.fraud_checks (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('payment', 'share')),
  target_id uuid not null,                       -- payment_requests.id or share_claims.id
  user_id uuid not null references auth.users(id) on delete cascade,
  score int not null check (score between 0 and 100),
  level text not null check (level in ('low', 'medium', 'high')),
  reasons jsonb not null default '[]',           -- [{code, weight, detail}]
  extracted jsonb not null default '{}',         -- what the vision model read from the image
  image_sha text,                                -- exact-copy fingerprint (SHA-256 of the uploaded file)
  model text,
  created_at timestamptz not null default now(),
  unique (kind, target_id)
);
create index if not exists fraud_checks_sha on public.fraud_checks (image_sha);
create index if not exists fraud_checks_user on public.fraud_checks (user_id);
create index if not exists fraud_checks_level on public.fraud_checks (level, created_at desc);

alter table public.fraud_checks enable row level security;   -- no policies: only the server reads it
revoke all on public.fraud_checks from anon, authenticated;
grant all on public.fraud_checks to service_role;
