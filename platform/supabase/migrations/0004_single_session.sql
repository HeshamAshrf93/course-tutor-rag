-- One account = one device at a time.
-- Logging in on a new device takes over the account; the old device is signed out on its next request.
-- Enforced in RLS, so every read/write (and every Edge Function that reads as the student) stops working on the old device.

create table public.active_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null,
  user_agent text,
  takeovers int not null default 0,          -- how many times another device took the account (sharing signal)
  updated_at timestamptz not null default now()
);
alter table public.active_sessions enable row level security;
create policy "own session read" on public.active_sessions for select using (user_id = auth.uid());

create or replace function public.current_session_id() returns uuid
language sql stable set search_path = public as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

-- True when the caller's login is the account's active one (or no device has claimed the account yet).
create or replace function public.is_active_session() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select a.session_id = public.current_session_id() from public.active_sessions a where a.user_id = auth.uid()),
    true)
$$;

-- p_force = true right after a password sign-in (this device takes over);
-- p_force = false when the app opens (claim only if nobody holds the account).
create or replace function public.claim_session(p_user_agent text, p_force boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_sid uuid := public.current_session_id();
begin
  if auth.uid() is null or v_sid is null then return false; end if;
  if p_force then
    insert into public.active_sessions (user_id, session_id, user_agent)
    values (auth.uid(), v_sid, left(p_user_agent, 200))
    on conflict (user_id) do update
      set takeovers = public.active_sessions.takeovers + (public.active_sessions.session_id <> excluded.session_id)::int,
          session_id = excluded.session_id, user_agent = excluded.user_agent, updated_at = now();
  else
    insert into public.active_sessions (user_id, session_id, user_agent)
    values (auth.uid(), v_sid, left(p_user_agent, 200))
    on conflict (user_id) do nothing;
  end if;
  return public.is_active_session();
end $$;

revoke all on function public.claim_session(text, boolean) from public, anon;
grant execute on function public.claim_session(text, boolean) to authenticated;
grant execute on function public.is_active_session() to authenticated;
grant execute on function public.current_session_id() to authenticated;
grant select on public.active_sessions to authenticated;
grant all on public.active_sessions to service_role;

-- Add the session check to the student's data policies. "(select ...)" lets Postgres evaluate it once per query.
drop policy "own subjects read" on public.subjects;
create policy "own subjects read" on public.subjects for select using (user_id = auth.uid() and (select public.is_active_session()));
drop policy "own subjects insert" on public.subjects;
create policy "own subjects insert" on public.subjects for insert with check (user_id = auth.uid() and paid_until is null and (select public.is_active_session()));

drop policy "own docs read" on public.documents;
create policy "own docs read" on public.documents for select using (user_id = auth.uid() and (select public.is_active_session()));
drop policy "own docs insert" on public.documents;
create policy "own docs insert" on public.documents for insert with check (
  user_id = auth.uid() and subject_id is not null and (select public.is_active_session())
  and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
);

drop policy "own sections read" on public.sections;
create policy "own sections read" on public.sections for select using (user_id = auth.uid() and (select public.is_active_session()));
drop policy "own sections insert" on public.sections;
create policy "own sections insert" on public.sections for insert with check (
  user_id = auth.uid() and (select public.is_active_session())
  and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid())
);

drop policy "own lessons read" on public.lessons;
create policy "own lessons read" on public.lessons for select using (user_id = auth.uid() and (select public.is_active_session()));
drop policy "own questions read" on public.questions;
create policy "own questions read" on public.questions for select using (user_id = auth.uid() and (select public.is_active_session()));
drop policy "own payments read" on public.payment_requests;
create policy "own payments read" on public.payment_requests for select using (user_id = auth.uid() and (select public.is_active_session()));
