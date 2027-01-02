\set n random(1,3000)
\set k random(1,5)
\set d random(1,5)
\set i random(0,2)
begin;
select md5('u'||:n)::uuid as uid, md5('s'||:n||'-'||:k)::uuid as sid, md5('d'||:n||'-'||:k||'-'||:d)::uuid as did, md5('c'||:n||'-'||:k||'-'||:d||'-'||:i)::uuid as cid \gset
select set_config('request.jwt.claims', '{"sub":"'||(':uid')||'","role":"authenticated","session_id":"'||(':uid')||'"}', true);
set local role authenticated;
select id,name,paid_until,access_plan,created_at,course_id from public.subjects order by created_at desc;
select public.my_trial_until();
select section_id,due_at from public.review_items where due_at<=now() order by due_at limit 20;
select section_id,content from public.lessons where section_id in (select section_id from public.review_items where due_at<=now() order by due_at limit 20);
select id,status,title from public.plan_tasks where day=current_date order by sort;
select id,title,due_date from public.assessments where due_date>=current_date order by due_date limit 20;
select public.my_quota();
commit;
