-- 0011: whole textbooks, not only lectures. Up to 2000 pages per file; sections keep the book's chapter title
-- (from the PDF's table of contents) so a long book is navigable chapter by chapter.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.documents'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%page_count%'
  loop execute format('alter table public.documents drop constraint %I', c); end loop;
end $$;
alter table public.documents add constraint documents_page_count_check check (page_count between 1 and 2000);
alter table public.sections add column if not exists chapter text check (chapter is null or char_length(chapter) <= 160);
