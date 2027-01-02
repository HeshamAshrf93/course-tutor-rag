\set n random(1,3000)
\set k random(1,5)
\set d random(1,5)
\set i random(0,2)
begin;
select md5('u'||:n)::uuid as uid, md5('s'||:n||'-'||:k)::uuid as sid, md5('d'||:n||'-'||:k||'-'||:d)::uuid as did, md5('c'||:n||'-'||:k||'-'||:d||'-'||:i)::uuid as cid \gset
select set_config('request.jwt.claims', '{"sub":"'||(':uid')||'","role":"authenticated","session_id":"'||(':uid')||'"}', true);
set local role authenticated;
select id,document_id,page_from,page_to,body from public.sections where id=':cid';
select content,user_id from public.lessons where section_id=':cid';
select * from public.my_open_mistakes(':cid',1,true);
select public.record_learning(':cid','lesson_done');
select public.touch_presence();
reset role;
select public.document_access(':uid',':did','lesson',3,5);
commit;
