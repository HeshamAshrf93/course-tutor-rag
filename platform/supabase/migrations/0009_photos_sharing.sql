-- 0009: reading photographed lectures + "explain this problem" (vision quota), and sharing a lecture with classmates.

-- Vision quota (OCR of hard pages and photo questions) -------------------------------------------
alter table public.usage_daily add column if not exists vision int not null default 0;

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
  elsif p_kind = 'vision' then
    update public.usage_daily set vision = vision + 1
      where user_id = p_user and day = current_date and vision < p_limit returning vision into v;
  else
    raise exception 'bad kind';
  end if;
  return v is not null;
end $$;
revoke all on function public.bump_usage(uuid, text, int) from public, anon, authenticated;
grant execute on function public.bump_usage(uuid, text, int) to service_role;

-- Sharing a lecture with classmates ------------------------------------------------------------------
-- The uploader creates a code (explicit consent); a classmate redeems it into one of their own subjects,
-- which makes a private copy. The copy follows the classmate's own subscription/trial like any upload.
alter table public.documents add column if not exists shared_from uuid references public.documents(id) on delete set null;

create table public.doc_shares (
  code text primary key check (code ~ '^[A-Z2-9]{8}$'),
  document_id uuid not null unique references public.documents(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  uses int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.doc_shares enable row level security;
create policy "own shares read" on public.doc_shares for select using (owner_id = auth.uid() and (select public.is_active_session()));
revoke all on public.doc_shares from anon, authenticated;
grant select on public.doc_shares to authenticated;
grant all on public.doc_shares to service_role;

-- Returns the share code for one of the caller's own uploaded lectures (creates it once).
create or replace function public.share_document(p_document uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text; i int;
begin
  if not public.is_active_session() then raise exception 'unauthorized'; end if;
  if not exists (select 1 from public.documents d where d.id = p_document and d.user_id = auth.uid() and d.subject_id is not null) then
    raise exception 'not_found';
  end if;
  select code into v_code from public.doc_shares where document_id = p_document;
  if v_code is not null then return v_code; end if;
  for i in 1..5 loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 8));
    begin
      insert into public.doc_shares (code, document_id, owner_id) values (v_code, p_document, auth.uid());
      return v_code;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

create or replace function public.unshare_document(p_document uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.doc_shares where document_id = p_document and owner_id = auth.uid();
$$;

-- Copies a shared lecture into one of the caller's subjects. Returns the new document id.
create or replace function public.import_shared(p_code text, p_subject uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_src uuid; v_new uuid;
begin
  if not public.is_active_session() then raise exception 'unauthorized'; end if;
  if not exists (select 1 from public.subjects s where s.id = p_subject and s.user_id = auth.uid() and s.course_id is null) then
    raise exception 'not_found';
  end if;
  select document_id into v_src from public.doc_shares where code = upper(trim(p_code));
  if v_src is null then raise exception 'bad_code'; end if;
  if exists (select 1 from public.documents where subject_id = p_subject and shared_from = v_src) then raise exception 'already_added'; end if;
  insert into public.documents (user_id, subject_id, title, page_count, weak_pages, shared_from)
    select auth.uid(), p_subject, d.title, d.page_count, d.weak_pages, d.id from public.documents d where d.id = v_src
    returning id into v_new;                                          -- the daily upload limit trigger applies here too
  insert into public.sections (document_id, user_id, idx, page_from, page_to, body)
    select v_new, auth.uid(), idx, page_from, page_to, body from public.sections where document_id = v_src;
  update public.doc_shares set uses = uses + 1 where document_id = v_src;
  return v_new;
end $$;

revoke all on function public.share_document(uuid), public.unshare_document(uuid), public.import_shared(text, uuid) from public, anon;
grant execute on function public.share_document(uuid), public.unshare_document(uuid), public.import_shared(text, uuid) to authenticated;
