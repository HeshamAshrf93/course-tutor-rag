-- 0041: Sohag University past exams, computing, second year second term (Hesham, 30 Dec 2026).
-- Source: a public Google Drive archive made by students (reached from the faculty's Telegram bot), not an official site, and each
-- row says so. As in 0040: described in our own words with a link, the paper itself is not copied, and everything enters as "pending".
-- Needs 0040 (subject_aliases).

insert into public.subject_aliases (key, canon)
  select public.norm_subject(v.name), public.norm_subject(v.canon) from (values
  ('Microprocessor', 'Microprocessors'), ('Micro Processors', 'Microprocessors'), ('Microprocessors and Assembly', 'Microprocessors'), ('Assembly Language', 'Microprocessors'), ('معالجات دقيقة', 'Microprocessors'), ('المعالجات الدقيقة', 'Microprocessors'), ('ميكروبروسيسور', 'Microprocessors'), ('مايكروبروسيسور', 'Microprocessors'),
  ('Discrete Math', 'Discrete Mathematics'), ('Discrete Maths', 'Discrete Mathematics'), ('Discrete Structures', 'Discrete Mathematics'), ('رياضيات متقطعة', 'Discrete Mathematics'), ('الرياضيات المتقطعة', 'Discrete Mathematics'), ('تراكيب محددة', 'Discrete Mathematics'), ('رياضيات محددة', 'Discrete Mathematics'),
  ('Probability & Statistics', 'Probability and Statistics'), ('Probability', 'Probability and Statistics'), ('Statistics and Probability', 'Probability and Statistics'), ('Probability Theory and Statistics', 'Probability and Statistics'), ('احتمالات وإحصاء', 'Probability and Statistics'), ('الاحتمالات والإحصاء', 'Probability and Statistics'), ('إحصاء واحتمالات', 'Probability and Statistics'), ('الإحصاء والاحتمالات', 'Probability and Statistics'), ('احتمالات', 'Probability and Statistics'),
  ('Object Oriented Programming 1', 'Object Oriented Programming'), ('Object Oriented Programming (1)', 'Object Oriented Programming'), ('Object-Oriented Programming', 'Object Oriented Programming'), ('OOP', 'Object Oriented Programming'), ('OOP 1', 'Object Oriented Programming'), ('OOP1', 'Object Oriented Programming'), ('برمجة كائنية', 'Object Oriented Programming'), ('البرمجة الكائنية', 'Object Oriented Programming'), ('برمجة شيئية', 'Object Oriented Programming'), ('البرمجة الشيئية', 'Object Oriented Programming'), ('برمجة موجهة للكائنات', 'Object Oriented Programming'), ('البرمجة الموجهة للكائنات', 'Object Oriented Programming'),
  ('Data Communication', 'Data Communications'), ('Data Communications and Networks', 'Data Communications'), ('اتصالات البيانات', 'Data Communications'), ('اتصالات بيانات', 'Data Communications'), ('تراسل البيانات', 'Data Communications'), ('نقل البيانات', 'Data Communications'),
  ('Technical Report Writing', 'Report Writing'), ('Technical Writing', 'Report Writing'), ('Report Writing Skills', 'Report Writing'), ('كتابة التقارير', 'Report Writing'), ('كتابة تقارير', 'Report Writing'), ('كتابة التقارير الفنية', 'Report Writing'), ('التقارير الفنية', 'Report Writing')
  ) v(name, canon) on conflict (key) do nothing;

insert into public.exam_bank (university, subject_name, subject_key, year, title, body)
  select v.university, v.subject_name, public.norm_subject(v.subject_name), v.year, v.title, v.body from (values
  ('جامعة سوهاج', 'Data Communications', 2021, 'ميدترم، حاسبات، الفرقة التانية (2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة اختيار من متعدد، ومعاهم الإجابات.
1. الـ switching: الفرق بين circuit-switched و datagram و virtual-circuit، مكونات الـ packet switch، وأنواع الـ switch زي crossbar و banyan.
2. توصيل البيوت بالإنترنت: الـ modem ومعاييره، الـ DSL، وشبكة الكابل والـ HFC.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1Ij-MenJiZUz8Bra3qVKWngPJHtWWsCaC/view'),
  ('جامعة سوهاج', 'Data Communications', 2021, 'فاينل، حاسبات، الفرقة التانية (يونيو 2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
60 درجة، حوالي 40 سؤال، كله اختيار من متعدد.
1. أساسيات الشبكات: اتجاهات الإرسال، تاريخ الشبكات، وهيئات المعايير.
2. طبقات الـ OSI: وظيفة كل طبقة، والـ headers، وأنواع العناوين.
3. الإشارات: التردد والزمن الدوري والـ bandwidth، ومسائل حساب قصيرة، وأوضاع الإرسال.
4. أوساط النقل: زاوية السقوط في الـ fiber، وانتشار الموجات.
5. الـ switching وشبكة الـ HFC والـ modulation فيها.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/17r8oGNDEym7OZmeyh92c6ji_UpZyXHLu/view'),
  ('جامعة سوهاج', 'Data Communications', 2022, 'ميدترم، حاسبات، الفرقة التانية (مايو 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعة، 20 درجة، 12 سؤال اختيار من متعدد، ومعاهم الإجابات.
1. اتجاهات الإرسال، وأول الشبكات، وهيئات المعايير.
2. طبقات الـ OSI: عددها، ووظيفة الـ transport، والتشفير في أنهي طبقة، وإضافة وشيل الـ headers.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1I_ddy8hrN61TZw6zEOiwCGHfwmipzfKy/view'),
  ('جامعة سوهاج', 'Data Communications', 2022, 'فاينل، حاسبات، الفرقة التانية (يونيو 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 60 درجة، كله اختيار من متعدد.
1. أساسيات: أنواع التوصيل، الـ topology، أنواع الشبكات حسب المساحة، البروتوكول، ومقاييس الأداء والأمان.
2. طبقات الـ OSI ووظيفة كل طبقة وخدماتها.
3. مشاكل الإرسال: attenuation و distortion و noise.
4. أوساط النقل، والـ switching، وشبكة الـ HFC.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1Sm5EwSfiIN4xbWO1I4pHseXkVduwQqvf/view'),
  ('جامعة سوهاج', 'Microprocessors', 2020, 'فاينل، حاسبات، الفرقة التانية (2020)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
70 درجة. اختيار من متعدد وصح وغلط. الورقة مكتوب عليها Computer Architecture.
1. معالج 8086: الـ registers، حجم الذاكرة، والـ buffer.
2. حساب العنوان physical و logical، وأول وآخر الـ data segment.
3. تحديد الـ addressing mode لأوامر MOV.
4. تحويل بين decimal و hexadecimal و binary، والـ flags والـ stack.
5. صح وغلط على الـ stack والـ flags وأوامر ADD و MOV.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1wYSDo8-jIwvfuhJSdA2KW6wV0HPmdbaH/view'),
  ('جامعة سوهاج', 'Microprocessors', 2021, 'ميدترم، حاسبات، الفرقة التانية (2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعة، 20 سؤال اختيار من متعدد. الورقة مكتوب عليها Computer Architecture.
1. تحويل أنظمة الأعداد.
2. حساب العناوين physical و logical وحدود الـ segment.
3. أماكن الذاكرة بعد أمر MOV، وتحديد الـ addressing mode.
4. الـ buses والـ registers والـ pipelining.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1ye6ZoupRXli4kTJ6rvWtU9GxAf_rz1Sc/view'),
  ('جامعة سوهاج', 'Microprocessors', 2021, 'فاينل، حاسبات، الفرقة التانية (يونيو 2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
40 درجة. اختيار من متعدد، وبعده صح وغلط.
1. أوامر assembly: CMP و XOR و CMC والقفز، وقيمة الـ register أو الـ flag بعد تنفيذ كود قصير.
2. تعريف البيانات: DB و DW و EQU و DUP، وأحجام الـ memory models.
3. حساب العناوين، والـ addressing modes.
4. الـ interrupts بتاعة DOS زي INT 21H.
5. صح وغلط على تركيب البرنامج والـ segments.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1bNCXZlXItJ7vHRiYVFUP-r2E36Cmn7dP/view'),
  ('جامعة سوهاج', 'Microprocessors', 2021, 'فاينل، هندسة كهرباء (يونيو 2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
50 درجة، 50 سؤال اختيار من متعدد. الامتحان لكلية الهندسة، ومواضيعه قريبة من امتحان الحاسبات.
1. معالج 8086: الذاكرة والـ registers والـ buses والـ pipelining.
2. حساب العناوين والـ addressing modes.
3. تعريف البيانات والـ memory models والـ interrupts.
4. نتيجة أوامر AND و XOR و CMP، وتحويل أنظمة الأعداد.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1FN7Q9HMzkfM_yHRa3n_Ntb6H6Jtf10AR/view'),
  ('جامعة سوهاج', 'Microprocessors', 2022, 'ميدترم، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
15 سؤال إلكتروني، اختيار من متعدد وصح وغلط.
1. جمع رقمين hexadecimal وقيمة كل flag بعده: AF و CF و SF و PF.
2. الـ addressing mode، والعنوان الـ logical.
3. صح وغلط على DW و DUP والـ interrupts.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1VxRfzEytKKgOREHJxugMWDFLVFqa8vo3/view'),
  ('جامعة سوهاج', 'Microprocessors', 2022, 'فاينل، هندسة كهرباء (يونيو 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
3 ساعات، 100 درجة. اختيار من متعدد، وبعده 20 صح وغلط. الامتحان لكلية الهندسة، ومواضيعه قريبة من امتحان الحاسبات.
1. الـ registers والـ buses والـ cache.
2. حساب العناوين وحدود الـ segment، والـ addressing modes.
3. الـ flags والـ stack، وأوامر الضرب والقسمة.
4. صح وغلط على الـ stack والـ flags والعناوين.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1WPb8jDvuohKr_8r67II5wnXufElG0zL_/view'),
  ('جامعة سوهاج', 'Microprocessors', 2022, 'عملي، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة إلكترونية اختيار من متعدد.
1. برنامج assembly كامل قدامك على الـ emulator بيجمع رقمين ويستخدم PUSH و POP: قيمة الـ registers والمتغيرات بعد التنفيذ.
2. قراية شاشة الـ emulator (برنامج emu8086).
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1qAaMpfek-g3q-0JBZfiBAXv_ym1qyRcI/view'),
  ('جامعة سوهاج', 'Microprocessors', 2023, 'ميدترم، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
20 سؤال اختيار من متعدد، كلهم على برنامج assembly واحد من 19 سطر، ومعاهم الإجابات.
1. قيمة SP و BX وباقي الـ registers بعد سطر معين.
2. العنوان الـ physical اللي اتخزنت فيه القيمة بعد PUSH.
3. الـ addressing mode لأسطر معينة.
4. عدد الـ flags اللي الأمر بيغيّرها، وقيمة ZF و SF.
5. تتبّع loop فيها ADC و DEC و JNZ.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1ESHqpniodGNmN_JFZfC8cR3YGEIO3c9J/view'),
  ('جامعة سوهاج', 'Microprocessors', 2023, 'عملي، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة إلكترونية قصيرة.
1. نتيجة أوامر منطقية زي XOR على رقمين hexadecimal.
2. اختيار الأمر أو الـ directive المناسب.
3. قيمة register أو flag بعد كود قصير.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1gOTL7-Ln6jgjFcaRV7tsZ9hu-W0tayX3/view'),
  ('جامعة سوهاج', 'Microprocessors', 2023, 'فاينل، حاسبات، الفرقة التانية (يونيو 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 50 درجة. اختيار من متعدد، وبعده صح وغلط.
1. حوالي 15 سؤال على برنامج assembly واحد: قيمة AX و BX و CX و DI والـ carry بعد أسطر معينة، ومكان التخزين في الذاكرة.
2. الـ registers والـ buses، وحساب العناوين.
3. الـ addressing modes.
4. صح وغلط على الـ memory models والـ stack والـ flags والـ interrupts.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1ZNk2Ak_Ds5JGVsVCD1sAUYUTQB_IScW2/view'),
  ('جامعة سوهاج', 'Microprocessors', 2023, 'فاينل، برنامج المعلوماتية الحيوية، حاسبات (يونيو 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 45 درجة، حوالي 45 سؤال اختيار من متعدد. الورقة مكتوب عليها Computer Architecture.
1. تحويل أنظمة الأعداد، والـ registers والـ buses.
2. حساب العناوين والـ addressing modes.
3. أوامر الضرب والقسمة والـ carry.
4. تتبّع برنامج assembly فيه loop: قيم الـ registers بعد أسطر معينة.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1ejkgEAtABeCKBiRPpttjQdhF6s6MvTNy/view'),
  ('جامعة سوهاج', 'Discrete Mathematics', 2021, 'ميدترم وفاينل، حاسبات، الفرقة التانية (يونيو 2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
امتحانين في ملف واحد.
الميدترم، نص ساعة: 8 أسئلة، اختار الرابط المنطقي اللي يخلّي العبارتين متكافئتين.
الفاينل، ساعتين، 4 أسئلة مقالي:
1. جداول صدق لعبارات مركبة.
2. إثبات قوانين De Morgan من غير جداول صدق.
3. إثبات إن الـ power set مع الاتحاد والتقاطع complemented lattice.
4. إثبات De Morgan في الـ Boolean algebra.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1jFhwoThfyW89mqwX6bsBN_1qlMH22YEA/view'),
  ('جامعة سوهاج', 'Discrete Mathematics', 2022, 'ميدترم، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
8 أسئلة اختيار من متعدد.
1. مواضيع الرياضيات المتقطعة، والـ power set للمجموعة الفاضية.
2. تبسيط تعبيرات في الـ Boolean algebra.
3. المنطق: تكافؤ الشرط، والصيغة السليمة (wff)، والـ expression tree.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1jGtHNFOMVhlOy6Ts9340qvAPixv70FUz/view'),
  ('جامعة سوهاج', 'Discrete Mathematics', 2022, 'فاينل، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
أغلبه اختيار من متعدد. الصورة مش واضحة في أجزاء، فالوصف للي اتقرا.
1. اختيار الرابط المنطقي اللي يحقق التكافؤ.
2. المجموعات: الـ power set، وتمثيل مجموعة جزئية بسلسلة bits.
3. الصيغ المتكافئة وتبسيطها.
4. الـ combinatorial network والتعبير الـ Boolean بتاعها.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1k9nS40UrnkNzUzj7f8hrWDBujuaRLYNG/view'),
  ('جامعة سوهاج', 'Discrete Mathematics', 2023, 'ميدترم، حاسبات، الفرقة التانية (أبريل 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
45 دقيقة، سؤالين مقالي.
1. جدول صدق لعبارتين مركبتين (شرط، وشرط مزدوج).
2. إثبات قوانين De Morgan في الـ Boolean algebra.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1EgMTIkSOuoXlU5xBw07urqbura5DfPVi/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2021, 'ميدترم وفاينل، حاسبات، الفرقة التانية (يونيو 2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
امتحانين في ملف واحد، اختيار من متعدد. الفاينل عليه 70 درجة.
1. الاحتمال: الأحداث المستقلة والمتنافية، والاحتمال الشرطي بمسألة عن مواعيد طيران.
2. الـ normal distribution والـ Poisson distribution.
3. دالة التوزيع التراكمي.
4. احتمال الاتحاد والتقاطع لتلات أحداث.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1kjagyfMhz_354rvzZ5Jt7X2s4rdyRn3F/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2022, 'كويز، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
سؤالين.
1. اختيار من متعدد: تجزئة الـ sample space، واحتمالات تلات أحداث، ومتوسط الـ exponential distribution.
2. إثبات قاعدة في الاحتمالات.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1kqzxnjd2kcSbbY3l9raHidAR29XXiiD0/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2022, 'ميدترم نموذج أ، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة إلكترونية اختيار من متعدد.
1. دالة كثافة احتمال: إيجاد الثابت، واحتمال شرطي، وتباين تحويل خطي.
2. احتمالات تلات أحداث، والأحداث المتنافية.
3. رمي عملة 12 مرة (binomial).
4. احتمالات الـ normal distribution.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1l949FfL1Fm3UsLrNymwd2H-2jidslPV0/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2022, 'ميدترم نموذج ب، حاسبات، الفرقة التانية (مايو 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة اختيار من متعدد.
1. الـ sample space، وقاعدة الاحتمال الكلي، والأحداث المستقلة والمتنافية.
2. دالة كثافة احتمال: إيجاد الثابت وحساب احتمال، ودالة التوزيع التراكمي.
3. الـ Poisson distribution واحتمال شرطي عليها.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1l31Yn18a0GtyrHbMuyyJLc4F08fLrnxp/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2022, 'فاينل، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 70 درجة، 20 سؤال اختيار من متعدد.
1. جدول تكراري: المتوسط والمنوال والوسيط والتباين والانحراف المعياري ومعامل الاختلاف.
2. معامل ارتباط Pearson ونوع الارتباط.
3. الاحتمال الكلي و Bayes بمسألة عن 3 ماكينات في مصنع.
4. متغير عشوائي متقطع: إيجاد الثابت واحتمالات.
5. الـ normal distribution والـ Poisson distribution.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1IlEJhxewGN1SitzfhP-9m1QJCpXcVD1t/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2023, 'كويز 1، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 درجات، 3 مسائل.
1. رمي زهرين: هل الحدثين مستقلين؟
2. احتمال شرطي على المكملات.
3. تباين عدد مرات الصورة في 3 رميات عملة.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1lPQNHBxI86hMg9XDKRACd3OYQeCs7dnW/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2023, 'ميدترم، حاسبات، الفرقة التانية، كود STAT 221 (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
4 أسئلة اختيار من متعدد محتاجة حل.
1. عدد أطفال الأسرة اللي يخلّي حدثين مستقلين.
2. احتمالات المكملات من الاتحاد والتقاطع.
3. احتمال شرطي في الاتجاهين.
4. إيجاد الثابت في دالة كثافة فيها قيمة مطلقة.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1_elsNAkrSwVOxZy1Da4VECnP4eOxr5uS/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2023, 'فاينل، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
14 سؤال اختيار من متعدد، أغلبهم مسائل.
1. احتمال شرطي وأحداث.
2. التباين من المجاميع، ومعامل الارتباط.
3. متغير عشوائي متقطع من متوسطه، والـ binomial بمثال امتحان اختيارات.
4. دوال كثافة احتمال: إيجاد الثابت والتباين واحتمال شرطي.
5. الـ normal distribution بقيم معطاة.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1ZRM4Mex0brK0ybDB4LNddpMQlGVx2bDP/view'),
  ('جامعة سوهاج', 'Probability and Statistics', 2024, 'فاينل، حاسبات، الفرقة التانية، كود STAT 221 (مايو 2024)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، اختيار من متعدد، قريب جداً من فاينل 2023.
1. احتمال شرطي وأحداث.
2. متغير عشوائي متقطع، والـ binomial: المتوسط والتباين.
3. دوال كثافة احتمال: إيجاد الثابت والتباين واحتمالات.
4. الـ normal distribution بقيم معطاة.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1x-BfTVrYTpmaXVf_XmYau4-l_qcRyTRd/view'),
  ('جامعة سوهاج', 'Object Oriented Programming', 2021, 'فاينل، حاسبات، الفرقة التانية (2021)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
اختيار من متعدد على C++، ومعاه الإجابات. الملف متجمّع من الطلبة وناقص منه أسئلة.
1. مفاهيم: الـ class والـ object، والـ constructor، والـ overloading، والـ access specifiers.
2. منع الـ inheritance بـ final، والـ pure virtual function.
3. ناتج أكواد فيها classes و inheritance.
4. إكمال كود polymorphism عشان يطلع ناتج معين.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1Zbv3h6QkVPPWQN8HDL-oQi_p22g5bMZN/view'),
  ('جامعة سوهاج', 'Object Oriented Programming', 2022, 'ميدترم، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
9 أسئلة على C++، اختيار من متعدد وصح وغلط، ومعاهم الإجابات.
1. تعريف class وعمل object.
2. إمتى بيشتغل الـ constructor والـ destructor.
3. كتابة الـ inheritance صح.
4. ناتج برنامجين، واحد منهم فيه nested class.
5. الفرق بين overloading و overriding.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1yFkChoXZXZiSy6XFFtocGC2fiLsaP7uI/view'),
  ('جامعة سوهاج', 'Object Oriented Programming', 2023, 'ميدترم، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة إلكترونية اختيار من متعدد، نظري.
1. الـ base class والـ derived class، ومستوى الـ abstraction.
2. الـ access specifiers والافتراضي منها.
3. الـ constructor والـ object.
4. الـ members اللي الـ derived class ما تقدرش توصلها.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1S6k2P5vj9H4xD6w9YFby92IJhrNSnHyO/view'),
  ('جامعة سوهاج', 'Object Oriented Programming', 2023, 'كويز عملي، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
سؤال واحد كود.
اكتب برنامج بـ class يقرا بيانات طلبة ودرجاتهم من ملف نصي، يحسب التقدير، ويكتب النتيجة في ملف تاني.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/14h9EW6_S01JR5w0mjB1PY4MF3SiaXgML/view'),
  ('جامعة سوهاج', 'Report Writing', 2022, 'ميدترم، حاسبات، الفرقة التانية (2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
9 أسئلة إلكترونية، اختيار من متعدد وصح وغلط.
1. التواصل: اللفظي وغير اللفظي، والتشويش، وعناصر عملية التواصل.
2. صفات الكتابة التقنية، وأجزاء التقرير.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1n7o1taao2taYk1VuQDN1zKyPzmGd2RGj/view'),
  ('جامعة سوهاج', 'Report Writing', 2022, 'فاينل، حاسبات، الفرقة التانية (يونيو 2022)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
60 درجة، 40 سؤال اختيار من متعدد، كل سؤال درجة ونص.
1. عناصر التواصل وأنواعه (شخصي، جماعي، عام).
2. أنواع التقارير: رسمي، معلوماتي، سنوي.
3. أجزاء التقرير وترتيبها: صفحة العنوان، الملخص، الخاتمة، التوصيات، الملاحق، الـ glossary.
4. أسلوب كتابة التقرير ومصادر المعلومات.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1XCxk6ab8I5-QLqpI2OXxBekACFXtn-R4/view'),
  ('جامعة سوهاج', 'Report Writing', 2023, 'كويز 1، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
10 أسئلة اختيار من متعدد.
1. دورة التواصل: المرسل والمستقبل والقناة والـ feedback.
2. عوائق التواصل وحلها.
3. نبرة الصوت ولغة الجسد، وتركيب الجملة.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1i9BN4Dml4Bze8c2119nIaaGOJxICURM3/view'),
  ('جامعة سوهاج', 'Report Writing', 2023, 'ميدترم، حاسبات، الفرقة التانية (2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
اختيار من متعدد وصح وغلط، حوالي 20 سؤال.
1. التواصل اللفظي وغير اللفظي، ولغة الجسد.
2. مميزات وعيوب التواصل المكتوب.
3. الـ encoding والـ decoding، والقناة، وبيئة التواصل.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1Y2yBrWaZdaKu_8KnKdFSUi1FbhCMwKKH/view'),
  ('جامعة سوهاج', 'Report Writing', 2023, 'فاينل، حاسبات، الفرقة التانية، كود HU221 (يونيو 2023)', 'وصف الامتحان (المواضيع وشكل الأسئلة، مش نص الورقة):
ساعتين، 60 درجة، 40 سؤال، اختيار من متعدد وصح وغلط، كل سؤال درجة ونص.
1. الكتابة التقنية وأنواع التقارير.
2. أجزاء التقرير: المقدمة، الملخص، الخاتمة، المراجع، الـ glossary.
3. عناصر التواصل والـ encoding.
4. مميزات التواصل المكتوب والشفوي، ومصادر المعلومات.
الورقة من أرشيف طلبة، مش موقع رسمي: https://drive.google.com/file/d/1EUEbUQjJzPlxONkI66Y8RTqQP7eUvE_K/view')
  ) v(university, subject_name, year, title, body);
