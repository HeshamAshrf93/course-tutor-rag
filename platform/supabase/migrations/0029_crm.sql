-- 0029: a small CRM for the admin. Each student gets a stage worked out from their activity (registered with no
-- lectures yet, in the free week, free week ending, free week over without paying, subscribed, subscription ended),
-- plus things the admin adds: phone, tags, notes, and a follow-up date with a note. Admin only.

create table if not exists public.crm_students (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text check (phone is null or char_length(phone) <= 30),
  tags text[] not null default '{}',
  follow_up_at date,
  follow_up_note text check (follow_up_note is null or char_length(follow_up_note) <= 300),
  updated_at timestamptz not null default now()
);
create table if not exists public.crm_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  author uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists crm_notes_user on public.crm_notes (user_id, created_at desc);
alter table public.crm_students enable row level security;
alter table public.crm_notes enable row level security;   -- no policies: only the admin functions below

create or replace function public.admin_crm() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(r order by r.created_at desc) from (
    select x.*,
      case
        when x.paid > 0 then 'paid'
        when x.ever_paid then 'expired'
        when now() >= x.created_at + interval '7 days' then 'trial_over'
        when x.docs = 0 and x.parts = 0 then 'new'
        when x.created_at + interval '7 days' - now() < interval '2 days' then 'trial_ending'
        else 'trial'
      end as stage
    from (
      select u.id, u.email, u.created_at, u.created_at + interval '7 days' as trial_ends,
             p.full_name as name, p.university, p.faculty, p.study_year,
             (select count(*) from public.subjects s where s.user_id = u.id and s.paid_until > now()) as paid,
             exists (select 1 from public.subjects s where s.user_id = u.id and s.paid_until is not null) as ever_paid,
             (select count(*) from public.documents d where d.user_id = u.id) as docs,
             (select count(distinct e.section_id) from public.learning_events e where e.user_id = u.id) as parts,
             (select count(*) from public.questions q where q.user_id = u.id) as questions,
             greatest(u.last_sign_in_at, (select last_seen from public.user_presence pr where pr.user_id = u.id),
                      (select max(e.created_at) from public.learning_events e where e.user_id = u.id)) as last_seen,
             coalesce(c.phone, (select r.sender from public.payment_requests r where r.user_id = u.id and r.sender ~ '^[0-9+ ]{8,}$'
                                order by r.created_at desc limit 1)) as phone,
             coalesce(c.tags, '{}') as tags, c.follow_up_at, c.follow_up_note,
             (select count(*) from public.crm_notes n where n.user_id = u.id) as notes
      from auth.users u
      left join public.profiles p on p.id = u.id
      left join public.crm_students c on c.user_id = u.id
      order by u.created_at desc limit 3000
    ) x
  ) r), '[]'::jsonb);
end $$;

create or replace function public.admin_crm_save(p_user uuid, p_phone text, p_tags text[], p_follow_up_at date, p_follow_up_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.crm_students (user_id, phone, tags, follow_up_at, follow_up_note, updated_at)
  values (p_user, nullif(trim(p_phone), ''),
          coalesce((select array_agg(distinct left(trim(t), 40)) from unnest(coalesce(p_tags, '{}')) t where trim(t) <> ''), '{}'),
          p_follow_up_at, nullif(trim(p_follow_up_note), ''), now())
  on conflict (user_id) do update set phone = excluded.phone, tags = excluded.tags, follow_up_at = excluded.follow_up_at,
    follow_up_note = excluded.follow_up_note, updated_at = now();
end $$;

create or replace function public.admin_crm_notes(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'body', body, 'created_at', created_at) order by created_at desc)
                   from public.crm_notes where user_id = p_user), '[]'::jsonb);
end $$;

create or replace function public.admin_crm_add_note(p_user uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.crm_notes (user_id, body, author) values (p_user, left(trim(p_body), 1000), auth.uid());
end $$;

create or replace function public.admin_crm_delete_note(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from public.crm_notes where id = p_id;
end $$;

revoke all on function public.admin_crm() from public, anon;
revoke all on function public.admin_crm_save(uuid, text, text[], date, text) from public, anon;
revoke all on function public.admin_crm_notes(uuid) from public, anon;
revoke all on function public.admin_crm_add_note(uuid, text) from public, anon;
revoke all on function public.admin_crm_delete_note(bigint) from public, anon;
grant execute on function public.admin_crm() to authenticated;
grant execute on function public.admin_crm_save(uuid, text, text[], date, text) to authenticated;
grant execute on function public.admin_crm_notes(uuid) to authenticated;
grant execute on function public.admin_crm_add_note(uuid, text) to authenticated;
grant execute on function public.admin_crm_delete_note(bigint) to authenticated;
