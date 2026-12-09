-- Practical lab (Hesham, 7 Dec 2026): every subject is "code" (programming), "math" (problems with numbers:
-- accounting, statistics, physics…) or "theory". Code subjects get tracing questions and code exercises,
-- math subjects get worked problems with new numbers. Mo3ed guesses the kind; the student can change it.
alter table public.subjects add column if not exists kind text check (kind in ('code', 'math', 'theory'));
alter table public.subjects add column if not exists kind_auto boolean not null default true;   -- false once the student chose

create or replace function public.set_subject_kind(p_subject uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('code', 'math', 'theory') then raise exception 'bad_kind'; end if;
  if not public.is_active_session() then raise exception 'session'; end if;
  update public.subjects set kind = p_kind, kind_auto = false where id = p_subject and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.set_subject_kind(uuid, text) from public, anon;
grant execute on function public.set_subject_kind(uuid, text) to authenticated;

-- Exercises. The answer key ("hidden") never leaves the server until the student solved it or gave up.
create table if not exists public.lab_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  type text not null check (type in ('trace', 'code', 'problem')),
  public jsonb not null,
  hidden jsonb not null,
  attempts int not null default 0,
  solved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lab_items_user on public.lab_items (user_id, created_at desc);
alter table public.lab_items enable row level security;      -- no policies: only the server reads it
revoke all on public.lab_items from anon, authenticated;
grant all on public.lab_items to service_role;
