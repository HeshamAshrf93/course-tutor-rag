-- 0022: final-review package, 3-subject bundle, shared past-exams bank (Hesham, 9 Dec 2026).
--   review  = 350 EGP: summary + past exams + mock exams + ask + exam plan, from 3 weeks before the finals until the term closes.
--             No step-by-step lessons or practical lab; upgrading to the term package costs the difference.
--   term    = includes everything, review included.
--   bundle3 = 1500 EGP: opens this subject now + 2 credits to open any other subject this term.

-- what a paid subject includes (null = full, for subjects paid before this change)
alter table public.subjects add column if not exists access_plan text;
alter table public.subjects drop constraint if exists subjects_access_plan;
alter table public.subjects add constraint subjects_access_plan check (access_plan is null or access_plan in ('term', 'summer', 'review'));

alter table public.payment_requests drop constraint if exists payment_requests_plan;
alter table public.payment_requests add constraint payment_requests_plan check (plan in ('term', 'summer', 'review', 'upgrade', 'bundle3'));

-- subject credits from bundles
create table if not exists public.subject_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid references public.payment_requests(id) on delete set null,
  total int not null check (total between 1 and 20),
  used int not null default 0 check (used >= 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (used <= total)
);
create index if not exists subject_credits_user on public.subject_credits (user_id, expires_at);
alter table public.subject_credits enable row level security;
drop policy if exists "own credits read" on public.subject_credits;
create policy "own credits read" on public.subject_credits for select using (user_id = auth.uid());
grant select on public.subject_credits to authenticated;
grant select, insert, update, delete on public.subject_credits to service_role;

-- Use one credit on one of my subjects: it opens with the full term package until the credit's term ends.
create or replace function public.use_subject_credit(p_subject uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.subject_credits; s public.subjects;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'not_allowed'; end if;
  select * into s from public.subjects where id = p_subject and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if s.paid_until is not null and s.paid_until > now() and coalesce(s.access_plan, 'term') <> 'review' then
    return jsonb_build_object('ok', false, 'error', 'already_paid');
  end if;
  select * into c from public.subject_credits
   where user_id = auth.uid() and used < total and expires_at > now() order by expires_at limit 1 for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_credits'); end if;
  update public.subject_credits set used = used + 1 where id = c.id;
  update public.subjects set paid_until = greatest(coalesce(paid_until, now()), c.expires_at), access_plan = 'term' where id = p_subject;
  return jsonb_build_object('ok', true, 'paid_until', c.expires_at, 'left', c.total - c.used - 1);
end $$;
revoke all on function public.use_subject_credit(uuid) from public, anon;
grant execute on function public.use_subject_credit(uuid) to authenticated;

-- Access check: a review-only subject can't open step-by-step lessons or the practical lab (kind 'lesson').
create or replace function public.document_access(p_user uuid, p_document uuid, p_kind text, p_free_lessons int, p_free_questions int)
returns text language plpgsql stable security definer set search_path = public, auth as $$
declare d record; v_paid timestamptz; v_plan text; v_created timestamptz;
begin
  select user_id, subject_id, course_id into d from public.documents where id = p_document;
  if not found then return 'locked'; end if;
  if d.course_id is not null then
    if exists (select 1 from public.courses where id = d.course_id and owner_id = p_user) then return 'paid'; end if;
    select s.paid_until, s.access_plan into v_paid, v_plan from public.course_members m join public.subjects s on s.id = m.subject_id
      where m.course_id = d.course_id and m.user_id = p_user;
    if not found then return 'locked'; end if;
  else
    if d.user_id <> p_user then return 'locked'; end if;
    select paid_until, access_plan into v_paid, v_plan from public.subjects where id = d.subject_id;
  end if;
  if v_paid is not null and v_paid > now() then
    if v_plan = 'review' and p_kind = 'lesson' then return 'review_only'; end if;
    return 'paid';
  end if;
  select created_at into v_created from auth.users where id = p_user;
  if v_created is not null and now() < v_created + interval '7 days' then return 'trial'; end if;
  return 'locked';
end $$;
revoke all on function public.document_access(uuid, uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.document_access(uuid, uuid, text, int, int) to service_role;

-- Review windows: the review package can be bought from these dates until the term closes (month-day, Cairo).
insert into public.app_settings (key, value) values
  ('review_windows', '{"opens": ["12-13", "05-15"]}'::jsonb)
on conflict (key) do nothing;

-- ---------- shared past-exams bank ----------
-- A student can share a past exam they added. It stays hidden until the admin approves it. Other students see the
-- university, subject and year, never who shared it.
create or replace function public.norm_subject(t text) returns text language sql immutable as $$
  select regexp_replace(translate(lower(coalesce(t, '')), 'أإآىةـ', 'ااايه'), '[^a-z0-9ء-ي]+', '', 'g')
$$;

create table if not exists public.exam_bank (
  id uuid primary key default gen_random_uuid(),
  shared_by uuid references auth.users(id) on delete set null,
  university text not null check (char_length(university) between 2 and 120),
  subject_name text not null check (char_length(subject_name) between 1 and 120),
  subject_key text not null,
  year int check (year between 2000 and 2100),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 20 and 20000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists exam_bank_key on public.exam_bank (subject_key, status);
alter table public.exam_bank enable row level security;   -- read through the functions below only
grant select, insert, update, delete on public.exam_bank to service_role;

-- Share one of my past exams to the bank (pending review).
create or replace function public.share_exam(p_exam uuid, p_year int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e record; uni text;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'not_allowed'; end if;
  select x.title, x.body, s.name into e from public.exams x join public.subjects s on s.id = x.subject_id
   where x.id = p_exam and x.user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  select university into uni from public.profiles where id = auth.uid();
  if exists (select 1 from public.exam_bank where shared_by = auth.uid() and md5(body) = md5(e.body)) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  insert into public.exam_bank (shared_by, university, subject_name, subject_key, year, title, body)
  values (auth.uid(), coalesce(uni, '—'), e.name, public.norm_subject(e.name),
          case when p_year between 2000 and 2100 then p_year end, e.title, e.body);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.share_exam(uuid, int) from public, anon;
grant execute on function public.share_exam(uuid, int) to authenticated;

-- Approved past exams for one of my subjects: my university first, then others.
create or replace function public.bank_exams(p_subject uuid) returns table (id uuid, university text, subject_name text, year int, title text, same_university boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.university, b.subject_name, b.year, b.title, b.university = p.university
  from public.subjects s
  join public.profiles p on p.id = auth.uid()
  join public.exam_bank b on b.subject_key = public.norm_subject(s.name) and b.status = 'approved'
  where s.id = p_subject and s.user_id = auth.uid() and public.is_active_session()
  order by (b.university = p.university) desc, b.year desc nulls last, b.created_at desc
  limit 40
$$;
revoke all on function public.bank_exams(uuid) from public, anon;
grant execute on function public.bank_exams(uuid) to authenticated;

-- Copy an approved bank exam into my subject so exam mode can use it.
create or replace function public.take_bank_exam(p_bank uuid, p_subject uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare b public.exam_bank; s public.subjects; new_id uuid;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'not_allowed'; end if;
  select * into s from public.subjects where id = p_subject and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  select * into b from public.exam_bank where id = p_bank and status = 'approved' and subject_key = public.norm_subject(s.name);
  if not found then raise exception 'not_found'; end if;
  select id into new_id from public.exams where user_id = auth.uid() and subject_id = p_subject and md5(body) = md5(b.body);
  if new_id is not null then return new_id; end if;
  insert into public.exams (user_id, subject_id, title, body)
  values (auth.uid(), p_subject, left(b.title || coalesce(' — ' || b.university, '') || coalesce(' ' || b.year::text, ''), 200), b.body)
  returning id into new_id;
  return new_id;
end $$;
revoke all on function public.take_bank_exam(uuid, uuid) from public, anon;
grant execute on function public.take_bank_exam(uuid, uuid) to authenticated;

-- ---------- lecture summaries (cached per document) ----------
create table if not exists public.doc_summaries (
  document_id uuid primary key references public.documents(id) on delete cascade,
  summary jsonb not null,
  model text,
  created_at timestamptz not null default now()
);
alter table public.doc_summaries enable row level security;   -- served by the summary function
grant select, insert, update, delete on public.doc_summaries to service_role;
