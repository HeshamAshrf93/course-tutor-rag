\timing on
set session_replication_role = replica;
-- realistic English lecture text from a 3000-word vocabulary
create temp table words as select row_number() over () n, w from (select distinct unnest(regexp_split_to_array(lower(body), '[^a-z]+')) w from seed_text) q where length(w)>1;
create temp table wn as select count(*) c from words;
create temp table bodies as select b n, string_agg(w.w,' ') body from (select b, (1+floor(power(random(),2.2)*((select c from wn)-1)))::int k from generate_series(1,400) b, generate_series(1,800) g) r join words w on w.n=r.k group by b;
update bodies set body=left(body,4500);
select avg(length(body)) from bodies;
create temp table u as select g n, md5('u'||g)::uuid id from generate_series(1,3000) g;
insert into auth.users(id,email,email_confirmed_at,created_at) select id,'s'||n||'@load.test',now(),now()-interval '20 days' from u;
insert into public.active_sessions(user_id,session_id) select id,id from u;
insert into public.profiles(id,full_name,university,faculty,study_year) select id,'Student '||n,'جامعة '||(n%25),'حاسبات ومعلومات',1+n%4 from u;
insert into public.subjects(id,user_id,name,paid_until,access_plan) select md5('s'||n||'-'||k)::uuid,id,'Subject '||k,now()+interval '90 days','term' from u,generate_series(1,5) k;
insert into public.student_access(user_id,paid_until) select id,now()+interval '90 days' from u on conflict do nothing;
insert into public.documents(id,user_id,subject_id,title,page_count) select md5('d'||n||'-'||k||'-'||d)::uuid,id,md5('s'||n||'-'||k)::uuid,'Lecture '||d,30 from u,generate_series(1,5) k,generate_series(1,5) d;
insert into public.sections(id,user_id,document_id,idx,page_from,page_to,body) select md5('c'||n||'-'||k||'-'||d||'-'||i)::uuid,id,md5('d'||n||'-'||k||'-'||d)::uuid,i,i*4+1,i*4+4,(select body from bodies where bodies.n=1+((u.n*31+k*7+d*13+i*17)%400)) || u.n from u,generate_series(1,5) k,generate_series(1,5) d,generate_series(0,4) i;
insert into public.lessons(section_id,user_id,model,content) select s.id,s.user_id,'m',jsonb_build_object('v',5,'base',3,'title','Part '||s.idx,'steps',(select jsonb_agg(jsonb_build_object('say',left(md5(random()::text||s.id||g)||s.body,420),'example',left(reverse(s.body),300),'page',1,'board',jsonb_build_object('heading','h','points',jsonb_build_array(left(s.body,60),left(s.body,70))))) from generate_series(1,5) g),'check',jsonb_build_object('question','q','options',jsonb_build_array('a','b','c','d'),'answer_index',1,'explain','e'),'summary',jsonb_build_array('x')) from public.sections s where s.user_id in (select id from u) and s.idx<3;
insert into public.learning_events(user_id,section_id,kind,created_at) select user_id,section_id,(array['lesson_done','check_right','check_wrong'])[g],now()-random()*interval '30 days' from public.lessons,generate_series(1,3) g where user_id in (select id from u);
insert into public.review_items(user_id,section_id,due_at) select user_id,section_id,now()+(random()*10-3)*interval '1 day' from public.lessons where user_id in (select id from u);
insert into public.student_mistakes(user_id,section_id,subject_id,question,picked,right_answer) select l.user_id,l.section_id,d.subject_id,'q','a','b' from public.lessons l join public.sections s on s.id=l.section_id join public.documents d on d.id=s.document_id where l.user_id in (select id from u) and random()<.25;
insert into public.usage_daily(user_id,day,lessons,questions) select id,current_date-g,3,4 from u,generate_series(0,30) g;
insert into public.assessments(id,user_id,subject_id,kind,title,due_date) select md5('a'||n||'-'||k)::uuid,id,md5('s'||n||'-'||k)::uuid,'final','Final',current_date+k*5 from u,generate_series(1,5) k;
insert into public.plan_tasks(user_id,assessment_id,day,kind,title) select id,md5('a'||n||'-1')::uuid,current_date+g-10,'study','Study task' from u,generate_series(1,40) g;
insert into public.ai_usage(at,user_id,fn,provider,model,tokens_in,tokens_out) select now()-random()*interval '30 days',id,'lesson','groq','m',3000,1500 from u,generate_series(1,120);
vacuum analyze;
select relname, pg_size_pretty(pg_total_relation_size(oid)), pg_total_relation_size(oid)/3000/1024 kb_per_student from pg_class where relkind='r' and relnamespace='public'::regnamespace order by pg_total_relation_size(oid) desc limit 9;
select pg_size_pretty(pg_database_size('m3'));
select pg_size_pretty(pg_relation_size('public.sections_fts')) fts;
