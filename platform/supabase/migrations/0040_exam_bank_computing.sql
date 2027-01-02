-- 0040: past exams that universities publish on their own sites, computing faculties first (Hesham, 29 Dec 2026).
-- Each row describes the paper in our own words (topics, question types, marks) and links to the original. The paper itself
-- is not copied: exam mode writes new questions in that style from the student's own lectures.
-- They enter as "pending", so nothing reaches students until it is approved in the dashboard.

-- Students name a subject in Arabic or English, so matching goes through its known names.
create table public.subject_aliases (key text primary key, canon text not null);
alter table public.subject_aliases enable row level security;   -- read through the functions below only
revoke all on public.subject_aliases from anon, authenticated;
grant all on public.subject_aliases to service_role;
insert into public.subject_aliases (key, canon)
  select public.norm_subject(v.name), public.norm_subject(v.canon) from (values
  ('Data Structure', 'Data Structures'), ('Data Structures and Algorithms', 'Data Structures'), ('هياكل البيانات', 'Data Structures'), ('هياكل بيانات', 'Data Structures'), ('تراكيب البيانات', 'Data Structures'), ('تراكيب بيانات', 'Data Structures'), ('DS', 'Data Structures'),
  ('Operating System', 'Operating Systems'), ('OS', 'Operating Systems'), ('نظم التشغيل', 'Operating Systems'), ('نظم تشغيل', 'Operating Systems'), ('أنظمة التشغيل', 'Operating Systems'),
  ('Database', 'Databases'), ('Database Systems', 'Databases'), ('Database Management Systems', 'Databases'), ('قواعد البيانات', 'Databases'), ('قواعد بيانات', 'Databases'), ('DB', 'Databases'),
  ('Math 3', 'Mathematics 3'), ('Math3', 'Mathematics 3'), ('رياضيات 3', 'Mathematics 3'), ('رياضة 3', 'Mathematics 3'),
  ('Introduction to Computer Science', 'Introduction to Computers'), ('Computer Introduction', 'Introduction to Computers'), ('مقدمة في الحاسبات', 'Introduction to Computers'), ('مقدمة حاسبات', 'Introduction to Computers'), ('مقدمة في الحاسب', 'Introduction to Computers'),
  ('Differential Equation', 'Differential Equations'), ('معادلات تفاضلية', 'Differential Equations'), ('المعادلات التفاضلية', 'Differential Equations'),
  ('Computer Security', 'Software Security'), ('Information Security', 'Software Security'), ('أمن المعلومات', 'Software Security'), ('أمن الحاسبات', 'Software Security'),
  ('AI', 'Artificial Intelligence'), ('ذكاء اصطناعي', 'Artificial Intelligence'), ('الذكاء الاصطناعي', 'Artificial Intelligence'),
  ('Signals & Systems', 'Signals and Systems'), ('Signals', 'Signals and Systems'), ('إشارات ونظم', 'Signals and Systems'),
  ('Introduction to Software Engineering', 'Software Engineering'), ('SE', 'Software Engineering'), ('هندسة البرمجيات', 'Software Engineering'), ('هندسة برمجيات', 'Software Engineering'),
  ('Algorithm', 'Algorithms'), ('Introduction to Algorithms', 'Algorithms'), ('Design and Analysis of Algorithms', 'Algorithms'), ('Analysis and Design of Algorithms', 'Algorithms'), ('Algorithms Analysis and Design', 'Algorithms'), ('الخوارزميات', 'Algorithms'), ('خوارزميات', 'Algorithms'), ('تحليل وتصميم الخوارزميات', 'Algorithms'), ('تصميم وتحليل الخوارزميات', 'Algorithms'),
  ('Computer Network', 'Computer Networks'), ('Networks', 'Computer Networks'), ('شبكات الحاسب', 'Computer Networks'), ('شبكات الحاسبات', 'Computer Networks'), ('شبكات حاسب', 'Computer Networks'), ('الشبكات', 'Computer Networks'), ('شبكات', 'Computer Networks'),
  ('C# .NET', 'Visual Programming'), ('البرمجة المرئية', 'Visual Programming'), ('برمجة مرئية', 'Visual Programming')
  ) v(name, canon) on conflict (key) do nothing;

create or replace function public.subject_canon(p_key text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select canon from public.subject_aliases where key = p_key), p_key)
$$;
revoke all on function public.subject_canon(text) from public, anon, authenticated;

-- Same as 0022, with the matching above.
create or replace function public.bank_exams(p_subject uuid) returns table (id uuid, university text, subject_name text, year int, title text, same_university boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.university, b.subject_name, b.year, b.title, b.university = p.university
  from public.subjects s
  join public.profiles p on p.id = auth.uid()
  join public.exam_bank b on public.subject_canon(b.subject_key) = public.subject_canon(public.norm_subject(s.name)) and b.status = 'approved'
  where s.id = p_subject and s.user_id = auth.uid() and public.is_active_session()
  order by (b.university = p.university) desc, b.year desc nulls last, b.created_at desc
  limit 40
$$;

create or replace function public.take_bank_exam(p_bank uuid, p_subject uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare b public.exam_bank; s public.subjects; new_id uuid;
begin
  if auth.uid() is null or not public.is_active_session() then raise exception 'not_allowed'; end if;
  select * into s from public.subjects where id = p_subject and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  select * into b from public.exam_bank where id = p_bank and status = 'approved'
    and public.subject_canon(subject_key) = public.subject_canon(public.norm_subject(s.name));
  if not found then raise exception 'not_found'; end if;
  select id into new_id from public.exams where user_id = auth.uid() and subject_id = p_subject and md5(body) = md5(b.body);
  if new_id is not null then return new_id; end if;
  insert into public.exams (user_id, subject_id, title, body)
  values (auth.uid(), p_subject, left(b.title || coalesce(' — ' || b.university, '') || coalesce(' ' || b.year::text, ''), 200), b.body)
  returning id into new_id;
  return new_id;
end $$;

insert into public.exam_bank (university, subject_name, subject_key, year, title, body)
  select v.university, v.subject_name, public.norm_subject(v.subject_name), v.year, v.title, v.body from (values
  ('جامعة بنها', 'Data Structures', 2013, 'فاينل، حاسبات، الفرقة التانية (ديسمبر 2013)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات. 9 أسئلة في 3 أقسام، والطالب بيختار 2 من 4 في القسم الأول و2 من 3 في الأخير.
1. 10 درجات للسؤال، مقالي وكود C++: خطوات heap sort على قايمة أرقام وبناء heap، دمج array مرتبين، عكس singly linked list، بناء hash table بدالة hash معطاة.
2. 20 درجة للسؤال، اكتشف الغلط وصلّحه: selection sort و bubble sort و insertion sort و linear search و binary search والحذف من heap والإضافة في doubly linked list.
3. 20 درجة للسؤال: queue كاملة بـ linked list، تتبّع binary search على array، تعديل bubble sort عشان يقف لو الـ array مرتبة.
الورقة الأصلية على موقع الجامعة: https://fci.bu.edu.eg/images/namazeg/2014term1/2/hyacil%20data.pdf'),
  ('جامعة بنها', 'Data Structures', 2015, 'فاينل، علوم (علوم حاسب)، المستوى التاني (يناير 2015)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 48 درجة، 4 أسئلة. فيه نموذج إجابة.
1. 12 درجة: تمثيل directed graph بـ adjacency matrix و adjacency list، حذف node من linked list، كتابة dequeue.
2. 12 درجة: بناء BST من ترتيب إضافة و postorder، مميزات وعيوب الـ linked list، رسم الشجرة بعد إضافة وحذف الـ root.
3. 16 درجة، كود: دمج linked list مع التانية، إضافة node في BST، بحث recursive في BST.
4. 8 درجات، كود: أصغر عنصر في stack باستخدام pop و isEmpty بس، طباعة BST بترتيب تصاعدي.
الورقة الأصلية على موقع الجامعة: https://fsci.bu.edu.eg/images/namazeg/1-2015/sa3at/hyakel.pdf'),
  ('جامعة بنها', 'Operating Systems', 2014, 'فاينل، حاسبات، الفرقة التالتة (مايو 2014)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات. سؤالين كبار (16 و49 درجة).
1. اختيار من متعدد وصح وغلط قصير، ومسألة CPU scheduling: Gantt chart ومتوسط waiting time لأربع processes.
2. مقالي: حالات الـ process، مكونات Linux، الـ system calls والـ API، الـ dual mode، أنواع الـ schedulers، تراكيب نظام التشغيل.
3. مقالي: message passing و shared memory، الـ process والـ thread، نماذج multithreading.
4. race condition بين processتين وحلها بـ semaphores، وأخطاء استخدام الـ semaphore.
الورقة الأصلية على موقع الجامعة: https://mail.fci.bu.edu.eg/images/namazeg/2-2014/3/OS3.pdf'),
  ('جامعة طنطا', 'Operating Systems', 2023, 'فاينل، حاسبات، كود CS341 (يناير 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 60 درجة. كله أسئلة موضوعية.
1. 60 بند: حوالي 40 اختيار من متعدد، وبعدها صح وغلط، وبعدها أسئلة على جداول ورسومات scheduling.
2. 20 صح وغلط.
3. المواضيع: خوارزميات CPU scheduling ومقاييسها، حالات الـ process، الـ kernel والـ system calls، race condition و mutual exclusion، deadlock، threads، virtualization والـ cloud، I/O والذاكرة، embedded systems، protection.
الورقة الأصلية على موقع الجامعة: https://ci.tanta.edu.eg/files/stu2025/2023/%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A9%20%D8%A7%D9%84%D8%AB%D8%A7%D9%84%D8%AB%D8%A9%20%D8%AA%D8%B1%D9%85%20%D8%A7%D9%84%D8%A7%D9%88%D9%842023.pdf'),
  ('جامعة بنها', 'Mathematics 3', 2017, 'فاينل، حاسبات، الفرقة التانية (يناير 2017)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 4 أسئلة، 95 درجة. فيه نموذج إجابة لجزء منه.
1. 20 درجة، 10 صح وغلط على المجموعات: power set، المكملة، الفرق، حاصل الضرب الديكارتي.
2. 35 درجة: عمليات على المجموعات، تركيب العلاقات، وإثبات هل العلاقة equivalence.
3. 20 درجة: تحديد أي graphs متشابهة (isomorphic)، و eigenvalues و eigenvectors لمصفوفة 3×3.
4. 20 درجة: معكوس مصفوفة 3×3، وحل نظام معادلات بـ Gauss-Jordan.
الورقة الأصلية على موقع الجامعة: https://fci.bu.edu.eg/images/namazeg/1-2017/2/Mathematics3.pdf'),
  ('جامعة بنها', 'Mathematics 3', 2020, 'فاينل، حاسبات، الفرقة التانية (يناير 2020)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 5 أسئلة مقالي، 95 درجة. فيه نموذج إجابة.
1. إثبات بالاستقراء الرياضي (قابلية القسمة)، وحل نظام 3×3 بالمصفوفة العكسية.
2. تكامل محدود من تعريفه كنهاية مجموع، و eigenvalues و eigenvectors لمصفوفة 3×3.
3. إثبات خاصيتين في المجموعات.
4. منطق القضايا: إثبات بقوانين الجبر، وجداول الصدق.
5. إثبات علاقة equivalence وفصولها، وإثبات إن المعكوس وحيد في عملية تجميعية.
الورقة الأصلية على موقع الجامعة: https://fci.bu.edu.eg/images/namazeg/1-2019-2020/Model_1_math.pdf'),
  ('جامعة بنها', 'Introduction to Computers', 2013, 'فاينل، حاسبات، الفرقة الأولى (ديسمبر 2013)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 105 درجة، 3 أسئلة.
1. 30 درجة، 30 بند اختيار وصح وغلط: مكونات الجهاز، الذاكرة، تحويل الأنظمة العددية، two''s complement، الشبكات، ترميز الحروف، أخطاء البرمجة.
2. 30 درجة، مقالي: العمليات الأساسية للكمبيوتر، وظايف نظام التشغيل، disk scheduling، ضغط البيانات، تمثيل الصوت والصورة.
3. 45 درجة، C++: مراحل الـ compilation، تحويل loops، تتبّع وتصليح كود، switch، برنامج ملفات، مثلث قائم الزاوية، nested loops.
الورقة الأصلية على موقع الجامعة: https://fci.bu.edu.eg/images/namazeg/2014term1/1/Introduction.pdf'),
  ('جامعة بنها', 'Differential Equations', 2022, 'فاينل، حاسبات، المستوى التاني، كود NBS204 (يونيو 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 50 درجة، 8 مسائل. فيه نموذج إجابة كامل.
1. معادلات الرتبة الأولى (5 لـ 6 درجات): متجانسة، integrating factor، Bernoulli.
2. معادلات خطية بمعاملات ثابتة (5 لـ 6 درجات): رتبة تانية بجذور مركبة، ورتبة تالتة.
3. غير متجانسة (5 لـ 9 درجات): طرف أيمن أسي، وكثيرة حدود، وأسي مضروب في دالة مثلثية.
الورقة الأصلية على موقع الجامعة: https://www.fci.bu.edu.eg/images/2021-2022/news/Differential_Equations.pdf'),
  ('جامعة بنها', 'Databases', 2014, 'فاينل، علوم (علوم حاسب)، المستوى التالت، كود MC357 (ديسمبر 2014)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 48 درجة، 4 أسئلة كل واحد 12. فيه نموذج إجابة.
1. مقالي: تعريف الـ DBMS، ومقارنة قواعد البيانات بنظام الملفات.
2. رسم بيئة نظام قواعد البيانات، تعريف مصطلحات الـ data model، ورسم ER diagram.
3. 5 استعلامات relational algebra على 3 جداول: selection و projection و join و intersection.
4. SQL على جداول موظفين ومشاريع: استعلامات وتعديل، stored procedure، و trigger.
الورقة الأصلية على موقع الجامعة: https://mail.fsci.bu.edu.eg/images/namazeg/1-2015/sa3at/Databases%20(MC357).pdf'),
  ('جامعة طنطا', 'Software Security', 2023, 'فاينل، حاسبات، كود CS354 (يناير 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 60 درجة.
1. 25 اختيار من متعدد.
2. 4 أسئلة قصيرة.
3. المواضيع: أهداف الأمان وأنواع التهديدات، قوة كلمات السر وتخزينها، التشفير المتماثل وغير المتماثل، DES و Triple DES، طرق التحقق والبصمات، access control، أنواع الـ malware، هجمات تحليل الشفرة، وحساب عدد احتمالات كلمة السر.
الورقة الأصلية على موقع الجامعة: https://ci.tanta.edu.eg/files/stu2025/2023/%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A9%20%D8%A7%D9%84%D8%AB%D8%A7%D9%84%D8%AB%D8%A9%20%D8%AA%D8%B1%D9%85%20%D8%A7%D9%84%D8%A7%D9%88%D9%842023.pdf'),
  ('جامعة طنطا', 'Artificial Intelligence', 2023, 'فاينل Selected Topics in AI، حاسبات، كود CS467 (يونيو 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
60 درجة، 40 اختيار من متعدد، وبعضهم على رسومات.
1. المواضيع: Turing test، أنواع المعرفة وتمثيلها، تقييم خوارزميات البحث و heuristics، semantic networks و frames و conceptual graphs.
2. minimax و alpha-beta pruning.
3. planning و blocks world، rational agents، تركيب الـ expert systems.
الورقة الأصلية على موقع الجامعة: https://ci.tanta.edu.eg/files/stu2025/2023/%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A9%20%D8%A7%D9%84%D8%AB%D8%A7%D9%84%D8%AB%D8%A9%20%D8%AA%D8%B1%D9%85%20%D8%A7%D9%84%D8%A7%D9%88%D9%842023.pdf'),
  ('جامعة طنطا', 'Signals and Systems', 2022, 'فاينل، حاسبات، كود IT341 (يناير 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 60 درجة، 6 أسئلة، وآخر سؤال هو الأكبر (28 درجة).
1. إشارات even و odd، تغيير مقياس وعكس إشارة continuous، إزاحة وعكس إشارة discrete.
2. causality وتصنيف الأنظمة، impulse sampling، خواص الـ convolution.
3. فايدة Fourier transform، و Laplace و Z transform وأنواعه.
الورقة الأصلية على موقع الجامعة: https://ci.tanta.edu.eg/files/stu2025/2023/%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A9%20%D8%A7%D9%84%D8%AB%D8%A7%D9%84%D8%AB%D8%A9%20%D8%AA%D8%B1%D9%85%20%D8%A7%D9%84%D8%A7%D9%88%D9%842023.pdf'),
  ('جامعة طنطا', 'Software Engineering', 2024, 'فاينل Introduction to Software Engineering، حاسبات، كود CS251 (مايو 2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 60 درجة، 60 بند.
1. 30 صح وغلط، و30 اختيار من متعدد.
2. المواضيع: مراحل عملية البرمجيات، plan-driven و agile و Scrum، جودة البرمجيات، prototyping.
3. المتطلبات: جمعها وتحليلها وكتابتها والتأكد منها، functional و non-functional، feasibility.
4. رسومات النمذجة: context و use case و sequence و class و state، والفرق بين verification و validation، وأخلاقيات المهنة.
الورقة الأصلية على موقع الجامعة: https://ci.tanta.edu.eg/files/stu2025/2024/%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A9%20%D8%A7%D9%84%D8%AB%D8%A7%D9%86%D9%8A%D8%A9%20%D8%AA%D8%B1%D9%85%20%D8%AB%D8%A7%D9%86%D9%89%202024.pdf'),
  ('جامعة أسيوط', 'Databases', 2024, 'فاينل، علوم، المستوى التالت، كود MC357 (2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 50 درجة، كله أسئلة موضوعية.
1. 25 اختيار من متعدد.
2. 25 صح وغلط.
3. المواضيع: أوامر SQL وأجزاء الاستعلام، خواص ACID، معمارية الـ DBMS والـ schemas، الـ ER والـ data models، normalization، indexing.
الورقة الأصلية على موقع الجامعة: https://b.aun.edu.eg/science/sites/default/files/pdf/lib_exams/second_term2024/IM2-3.pdf'),
  ('جامعة أسيوط', 'Algorithms', 2024, 'فاينل، علوم، المستوى التالت، كود MC353 (2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 50 درجة، كله أسئلة موضوعية.
1. 25 اختيار من متعدد.
2. 25 صح وغلط.
3. المواضيع: Big-O، خوارزميات الترتيب والبحث، recursion و recursion trees، Master Theorem، divide and conquer.
الورقة الأصلية على موقع الجامعة: https://b.aun.edu.eg/science/sites/default/files/pdf/lib_exams/second_term2024/IM2-3.pdf'),
  ('جامعة أسيوط', 'Computer Networks', 2024, 'فاينل شبكات الحاسب (2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 50 اختيار من متعدد.
1. المواضيع: أطراف الشبكة وقلبها، packet switching، DSL، طبقات OSI و TCP/IP.
2. حسابات delay و throughput.
3. بروتوكولات HTTP و SMTP و DNS، الفرق بين TCP و UDP، وهجمات DoS.
الورقة الأصلية على موقع الجامعة: https://b.aun.edu.eg/science/sites/default/files/pdf/lib_exams/second_term2024/IM2-3.pdf'),
  ('جامعة أسيوط', 'Visual Programming', 2024, 'فاينل C# و .NET، حاسبات ومعلومات (يناير 2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 50 درجة، 25 اختيار من متعدد.
1. المواضيع: أساسيات C# و .NET، البرمجة الشيئية.
2. Razor Pages، نموذج client-server، HSTS.
الورقة الأصلية على موقع الجامعة: https://b.aun.edu.eg/science/sites/default/files/pdf/lib_exams/second_term2024/IM2-3.pdf'),
  ('جامعة أسيوط', 'Operating Systems', 2024, 'فاينل، حاسبات ومعلومات، كود CS321 (يناير 2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 50 درجة، 25 اختيار من متعدد.
1. المواضيع: الـ processes والـ system calls، virtualization، address space، إدارة الذاكرة.
2. حسابات scheduling: FIFO و SJF و PSJF و RR، مع completion time و response time.
الورقة الأصلية على موقع الجامعة: https://b.aun.edu.eg/science/sites/default/files/pdf/lib_exams/second_term2024/IM2-3.pdf'),
  ('جامعة الملك سعود', 'Operating Systems', 2016, 'فاينل، كود CSC 227 (خريف 2016)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
40 درجة، 9 أسئلة. فيه إجابات لجزء منه.
1. 10 درجات: 20 اختيار من متعدد.
2. 12 درجة، إجابات قصيرة: caching و clustering، تراكيب نظام التشغيل، الـ PCB والـ schedulers، multithreading.
3. 3 درجات: خوارزمية Peterson.
4. 7 درجات: Gantt chart و turnaround لـ FCFS و SJF.
5. 8 درجات: segmentation و two-level paging، وتوزيع الذاكرة بـ first و best و worst fit.
الورقة الأصلية على موقع الجامعة: https://faculty.ksu.edu.sa/sites/default/files/solution_csc227fall2016_finalexam.pdf'),
  ('MIT', 'Algorithms', 2020, 'فاينل Introduction to Algorithms، كود 6.006 (ربيع 2020)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 180 درجة. مستوى صعب، وأغلبه تصميم خوارزمية مع تبرير.
1. 40 درجة: 10 صح وغلط مع التعليل.
2. 38 درجة: ترتيب في وقت خطي، وإيجاد أربع عناصر في O(n²).
3. 20 درجة: تصميم data structure.
4. 32 درجة، graphs: connectivity، وأقصر مسار على graph ملوّن.
5. 48 درجة، dynamic programming: رحلة بميزانية، عدّ مجموعات جزئية، ترتيب قعدة.
الورقة الأصلية على موقع الجامعة: https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/e03194e510866d81da1071da884876e3_MIT6_006S20_final.pdf'),
  ('جامعة بنها', 'Algorithms', 2018, 'فاينل، علوم، المستوى التالت، كود 353 (ديسمبر 2018)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 80 درجة، 4 أسئلة كل واحد 20. فيه نموذج إجابة للخوارزميات.
كل سؤال: اكتب الخوارزمية وارسم الـ flowchart.
1. بحث خطي في array ببعدين، ومجموع متسلسلة.
2. أكبر رقم في مجموعة، ودالة متعددة القاعدة.
3. bubble sort تصاعدي، واختبار العدد الأولي.
4. insertion sort.
الورقة الأصلية على موقع الجامعة: https://fsci.bu.edu.eg/images/namazeg2018-2019/3/Algorithms.pdf'),
  ('University of Central Florida', 'Data Structures', 2024, 'امتحان Computer Science Foundation (أغسطس 2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
100 درجة، 12 سؤال في 4 أقسام، كل قسم 25. من غير آلة حاسبة.
1. أساسيات، كود C: نسخ array في ذاكرة dynamic، نقل نص linked list للآخر، تتبّع queue.
2. متقدم: تتبّع دالة recursive على binary tree، hash table بـ linear probing، رسم AVL tree.
3. تحليل: Big-O، تقدير وقت التشغيل لما n يكبر، حساب summation.
4. خوارزميات: عدّ بالـ recursion، تكملة quicksort على linked list، bitwise operators.
الورقة الأصلية على موقع الجامعة: https://www.cs.ucf.edu/registration/exm/fall2024/FE-Aug24.pdf')
  ) v(university, subject_name, year, title, body);
