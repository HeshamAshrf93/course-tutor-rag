-- 0019: give a discount to someone who hasn't signed up yet (Hesham, 8 Dec 2026).
-- The discount is saved against the email; when an account with that email exists and the email is
-- confirmed (Google sign-in is confirmed straight away), the discount moves to that account.

alter table public.discounts alter column user_id drop not null;
alter table public.discounts add column if not exists email text check (email is null or char_length(email) <= 200);
alter table public.discounts drop constraint if exists discounts_owner;
alter table public.discounts add constraint discounts_owner check (user_id is not null or email is not null);
create index if not exists discounts_waiting_email on public.discounts (lower(email)) where user_id is null;

-- Attach waiting discounts to this user. Only a confirmed email counts, so nobody can grab a
-- discount by signing up with someone else's address.
create or replace function public.claim_email_discounts(p_user uuid) returns int
language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  update public.discounts d set user_id = p_user
   from auth.users u
   where u.id = p_user and u.email_confirmed_at is not null
     and d.user_id is null and lower(d.email) = lower(u.email);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.claim_email_discounts(uuid) from public, anon, authenticated;
grant execute on function public.claim_email_discounts(uuid) to service_role;

create or replace function public.on_auth_user_email_discounts() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.email_confirmed_at is not null then
    perform public.claim_email_discounts(new.id);
  end if;
  return new;
end $$;
revoke all on function public.on_auth_user_email_discounts() from public, anon, authenticated;

drop trigger if exists email_discounts_on_signup on auth.users;
create trigger email_discounts_on_signup
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.on_auth_user_email_discounts();
