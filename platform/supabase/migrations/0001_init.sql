-- Mo3ed v0 schema. Every row belongs to one student; RLS keeps students isolated.
-- Lessons, answers and usage are written only by Edge Functions (service role).

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  university text not null check (char_length(university) between 2 and 120),
  faculty text not null check (char_length(faculty) between 2 and 120),
  study_year smallint not null check (study_year between 1 and 7),
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  page_count int not null check (page_count between 1 and 400),
  weak_pages int[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.documents (user_id, created_at desc);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  idx int not null check (idx between 0 and 199),
  page_from int not null,
  page_to int not null,
  body text not null check (char_length(body) between 1 and 9000),
  unique (document_id, idx)
);
-- Expression index instead of a stored tsvector column: same search speed, less disk on the free plan.
create index sections_fts on public.sections using gin (to_tsvector('simple', body));
create index on public.sections (document_id, idx);

create table public.lessons (
  section_id uuid primary key references public.sections(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  question text not null,
  answer jsonb not null,
  created_at timestamptz not null default now()
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  step int,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create table public.usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  lessons int not null default 0,
  questions int not null default 0,
  primary key (user_id, day)
);

-- Row Level Security -------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.sections enable row level security;
alter table public.lessons enable row level security;
alter table public.questions enable row level security;
alter table public.feedback enable row level security;
alter table public.usage_daily enable row level security;

create policy "own profile read" on public.profiles for select using (id = auth.uid());
create policy "own profile insert" on public.profiles for insert with check (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "own docs read" on public.documents for select using (user_id = auth.uid());
create policy "own docs insert" on public.documents for insert with check (user_id = auth.uid());
create policy "own docs delete" on public.documents for delete using (user_id = auth.uid());

create policy "own sections read" on public.sections for select using (user_id = auth.uid());
create policy "own sections insert" on public.sections for insert with check (
  user_id = auth.uid()
  and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid())
);

create policy "own lessons read" on public.lessons for select using (user_id = auth.uid());
create policy "own questions read" on public.questions for select using (user_id = auth.uid());
create policy "own usage read" on public.usage_daily for select using (user_id = auth.uid());
create policy "own feedback insert" on public.feedback for insert with check (
  user_id = auth.uid()
  and exists (select 1 from public.sections s where s.id = section_id and s.user_id = auth.uid())
);

-- Abuse limits ---------------------------------------------------------------
create or replace function public.limit_documents() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.documents
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 15 then
    raise exception 'daily_upload_limit';
  end if;
  return new;
end $$;
create trigger documents_limit before insert on public.documents
  for each row execute function public.limit_documents();

-- Atomic usage counter used by Edge Functions. Returns false when over the limit.
create or replace function public.bump_usage(p_user uuid, p_kind text, p_limit int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.usage_daily (user_id) values (p_user) on conflict do nothing;
  if p_kind = 'lesson' then
    update public.usage_daily set lessons = lessons + 1
      where user_id = p_user and day = current_date and lessons < p_limit returning lessons into v;
  elsif p_kind = 'question' then
    update public.usage_daily set questions = questions + 1
      where user_id = p_user and day = current_date and questions < p_limit returning questions into v;
  else
    raise exception 'bad kind';
  end if;
  return v is not null;
end $$;
revoke all on function public.bump_usage(uuid, text, int) from public, anon, authenticated;

-- Full-text search inside one document. p_query is an OR-joined list of sanitized words built by the Edge Function, e.g. 'stack | push | pop'.
-- (called by the ask function with the student's JWT, so RLS applies).
create or replace function public.search_sections(p_document uuid, p_query text, p_limit int default 3)
returns table (id uuid, idx int, page_from int, page_to int, body text)
language sql stable security invoker set search_path = public as $$
  select s.id, s.idx, s.page_from, s.page_to, s.body
  from public.sections s
  where s.document_id = p_document
    and to_tsvector('simple', s.body) @@ to_tsquery('simple', p_query)
  order by ts_rank(to_tsvector('simple', s.body), to_tsquery('simple', p_query)) desc
  limit least(p_limit, 5);
$$;
