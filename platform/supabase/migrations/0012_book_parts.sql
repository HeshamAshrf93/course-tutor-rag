-- 0012: books have more than 200 parts. The old check (idx 0..199) made big books fail when saving.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.sections'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%idx%'
  loop execute format('alter table public.sections drop constraint %I', c); end loop;
end $$;
alter table public.sections add constraint sections_idx_check check (idx between 0 and 1199);
