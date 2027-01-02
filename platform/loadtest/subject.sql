\set n random(1,3000)
\set k random(1,5)
\set d random(1,5)
\set i random(0,2)
begin;
select md5('u'||:n)::uuid as uid, md5('s'||:n||'-'||:k)::uuid as sid, md5('d'||:n||'-'||:k||'-'||:d)::uuid as did, md5('c'||:n||'-'||:k||'-'||:d||'-'||:i)::uuid as cid \gset
select set_config('request.jwt.claims', '{"sub":"'||(':uid')||'","role":"authenticated","session_id":"'||(':uid')||'"}', true);
set local role authenticated;
select id,title,page_count,created_at from public.documents where subject_id=':sid' order by created_at desc;
select s.id,s.idx,s.page_from,l.content->>'title' from public.sections s left join public.lessons l on l.section_id=s.id where s.document_id=':did' order by s.idx;
commit;
