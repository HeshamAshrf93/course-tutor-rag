-- Mo3ed: subjects + manual payments (Vodafone Cash / InstaPay), confirmed by an admin.
-- Students can only READ their payment rows; every write goes through the `pay` Edge Function.

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  paid_until timestamptz,                -- set only by the pay function after admin approval
  created_at timestamptz not null default now()
);
create index on public.subjects (user_id, created_at desc);

alter table public.documents add column subject_id uuid references public.subjects(id) on delete cascade;
create index on public.documents (subject_id);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  ref text not null unique,                       -- shown to the student, e.g. M3-4821
  amount int not null check (amount > 0),         -- EGP, decided by the server
  method text not null check (method in ('vodafone_cash', 'instapay')),
  sender text,                                    -- wallet number / InstaPay address the money came from
  txn_ref text,                                   -- transaction number from the SMS / app
  receipt_path text,                              -- storage path in the private "receipts" bucket
  status text not null default 'pending' check (status in ('pending', 'submitted', 'approved', 'rejected', 'expired')),
  reject_reason text,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create unique index payment_txn_unique on public.payment_requests (method, lower(txn_ref)) where txn_ref is not null and status <> 'rejected';
create index on public.payment_requests (status, submitted_at);
create index on public.payment_requests (user_id, created_at desc);

alter table public.subjects enable row level security;
alter table public.admins enable row level security;
alter table public.payment_requests enable row level security;

create policy "own subjects read" on public.subjects for select using (user_id = auth.uid());
create policy "own subjects insert" on public.subjects for insert with check (user_id = auth.uid() and paid_until is null);
create policy "own subjects delete" on public.subjects for delete using (user_id = auth.uid() and paid_until is null);
create policy "own payments read" on public.payment_requests for select using (user_id = auth.uid());
-- admins table: no policies => invisible to clients.

-- Documents must belong to one of the student's own subjects.
drop policy "own docs insert" on public.documents;
create policy "own docs insert" on public.documents for insert with check (
  user_id = auth.uid()
  and subject_id is not null
  and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
);

create or replace function public.limit_subjects() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.subjects where user_id = new.user_id) >= 20 then
    raise exception 'subject_limit';
  end if;
  return new;
end $$;
create trigger subjects_limit before insert on public.subjects
  for each row execute function public.limit_subjects();

-- Private bucket for receipt images (max 2 MB, images only). Students upload into their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "receipts upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts read own" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- Is this student allowed to use this document? 'paid', 'trial' (free taste) or 'locked'.
-- Trial = up to p_free_lessons lessons and p_free_questions questions across all unpaid subjects.
create or replace function public.document_access(p_user uuid, p_document uuid, p_kind text, p_free_lessons int, p_free_questions int)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_paid timestamptz; v_used int;
begin
  select s.paid_until into v_paid
  from public.documents d join public.subjects s on s.id = d.subject_id
  where d.id = p_document and d.user_id = p_user and s.user_id = p_user;
  if not found then return 'locked'; end if;
  if v_paid is not null and v_paid > now() then return 'paid'; end if;
  if p_kind = 'lesson' then
    select count(*) into v_used from public.lessons l
      join public.sections x on x.id = l.section_id
      join public.documents d on d.id = x.document_id
      join public.subjects s on s.id = d.subject_id
      where l.user_id = p_user and (s.paid_until is null or s.paid_until <= now());
    return case when v_used < p_free_lessons then 'trial' else 'locked' end;
  else
    select count(*) into v_used from public.questions q
      join public.documents d on d.id = q.document_id
      join public.subjects s on s.id = d.subject_id
      where q.user_id = p_user and (s.paid_until is null or s.paid_until <= now());
    return case when v_used < p_free_questions then 'trial' else 'locked' end;
  end if;
end $$;
revoke all on function public.document_access(uuid, uuid, text, int, int) from public, anon, authenticated;

-- Explicit API grants (the project does not auto-grant new tables). RLS above still decides which rows each student sees.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.search_sections(uuid, text, int) to authenticated;
grant execute on function public.bump_usage(uuid, text, int) to service_role;
grant execute on function public.document_access(uuid, uuid, text, int, int) to service_role;
