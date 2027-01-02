import { useEffect, useState } from "react";

// UI language (Arabic default, English optional). Lesson content itself is generated in Egyptian Arabic.
const DICT = {
  ar: {
    "app.name": "Mo3ed",
    "nav.skip": "اقفز للمحتوى",
    "nav.signout": "خروج",
    "nav.admin": "لوحة التحكم",
    "nav.demo": "وضع تجريبي",
    "lang.switch": "اللغة",

    "auth.badge": "أول أسبوع مجانًا",
    "auth.title": "محاضرتك، على مهلك.",
    "auth.lead": "ارفع محاضرتك، وهشرحهالك خطوة بخطوة على السبورة",
    "auth.google": "كمّل بحساب Google",
    "auth.facebook": "كمّل بحساب Facebook",
    "auth.or": "أو بالإيميل",
    "auth.tab.signin": "تسجيل الدخول",
    "auth.tab.signup": "حساب جديد",
    "auth.email": "البريد الإلكتروني",
    "auth.email.ph": "أدخل بريدك الإلكتروني",
    "auth.password": "كلمة المرور",
    "auth.password.ph": "أدخل كلمة المرور",
    "auth.password.hint": "8 حروف أو أكتر.",
    "auth.show": "إظهار",
    "auth.hide": "إخفاء",
    "auth.forgot": "نسيت كلمة المرور؟",
    "auth.submit.signin": "ادخل وابدأ تتعلّم",
    "auth.submit.signup": "اعمل حسابك وابدأ",
    "auth.wait": "لحظة…",
    "auth.ai_note": "مُعيد مساعد بالذكاء الاصطناعي، والصوت اللي بتسمعه مولّد.",
    "auth.confirm_sent": "بعتنالك إيميل تأكيد. افتحه ودوس على اللينك، وبعدين ادخل.",
    "auth.bad_login": "الإيميل أو كلمة المرور غلط.",
    "auth.exists": "الإيميل ده متسجل قبل كده. ادخل بيه.",
    "auth.error": "حصلت مشكلة، جرّب تاني.",
    "auth.demo": "ده وضع تجريبي: أي إيميل وكلمة مرور هيشتغلوا، ومفيش حاجة بتتحفظ.",
    "auth.oauth_demo": "الدخول بجوجل وفيسبوك بيشتغل في النسخة الحقيقية بس.",
    "auth.reset_sent": "لو الإيميل ده متسجل عندنا، هيوصلك لينك تغيّر بيه كلمة المرور.",
    "auth.reset_title": "اختار كلمة مرور جديدة",
    "auth.reset_save": "احفظ كلمة المرور",
    "auth.reset_done": "اتغيّرت كلمة المرور.",
    "auth.forgot_title": "نرجّعلك حسابك",
    "auth.forgot_lead": "اكتب إيميلك، وهنبعتلك لينك تغيّر بيه كلمة المرور.",
    "auth.forgot_send": "ابعت اللينك",
    "auth.back": "رجوع لتسجيل الدخول",
    "footer.terms": "الشروط والأحكام",
    "footer.privacy": "سياسة الخصوصية",
    "footer.ai": "سياسة استخدام الذكاء الاصطناعي",
    "footer.contact": "تواصل معانا",
    "legal.back": "رجوع",
    "legal.updated": "آخر تحديث: {date}",
    "legal.contact": "تواصل معانا",

    "onb.title": "أهلًا بيك في Mo3ed",
    "onb.lead": "خلّينا نجهّز مكانك للمذاكرة. اختار جامعتك وكليتك صح، عشان نوريك امتحانات سنين فاتت من نفس جامعتك.",
    "onb.name": "اسمك",
    "onb.university": "الجامعة",
    "onb.faculty": "الكلية",
    "onb.faculty.ph": "مثلًا: حاسبات ومعلومات",
    "onb.year": "السنة الدراسية",
    "onb.years": ["الأولى", "التانية", "التالتة", "الرابعة", "الخامسة", "السادسة", "السابعة"],
    "onb.go": "يلا نبدأ",
    "onb.note": "بنستخدم بيانات دراستك عشان ننظّم موادك.",
    "onb.error": "ما قدرتش أحفظ البيانات، جرّب تاني.",

    "home.hello": "أهلًا يا {name}، نكمّل مذاكرة؟",
    "home.year": "السنة {year}",
    "home.add.title": "ضيف مادة",
    "home.add.lead": "ضيف المادة، وارفع محاضراتها جواها. أول أسبوع من تسجيلك مجاني بالكامل.",
    "home.add.ph": "مثلًا: Data Structures",
    "home.add.btn": "ضيف",
    "home.mine": "موادي",
    "home.empty": "لسه ماضفتش أي مادة.",
    "home.note": "كل مادة ليها محاضراتها وأسئلتها، من ملفاتك انت.",
    "chip.open_until": "مفتوحة حتى {date}",
    "chip.trial_days": "تجربة مجانية — فاضل {n}",
    "chip.trial_ended": "التجربة خلصت",
    "days.1": "يوم واحد",
    "days.2": "يومين",
    "days.n": "{n} أيام",
    "loading": "بحمّل…",

    "subj.back": "موادي",
    "subj.missing": "المادة دي مش موجودة.",
    "subj.paid": "المادة مفتوحة لحد {date}.",
    "subj.trial": "تجربة مجانية: فاضل {days}، وتقدر تستخدم كل حاجة.",
    "subj.ended": "تجربتك خلصت. افتح المادة عشان تكمّل شرح محاضراتك.",
    "subj.upload.title": "اسحب ملف PDF هنا",
    "subj.upload.or": "أو اختار من جهازك",
    "subj.upload.btn": "اختار ملف PDF",
    "subj.upload.note": "الملف بيتقري على جهازك، وبنحفظ النص المستخرج بس.",
    "subj.upload.progress": "جاري قراءة الملف على جهازك…",
    "subj.weak": "الملف جاهز. فيه {n} صفحة ما قدرتش أقراها (غالبًا صور): {pages}.",
    "subj.lectures": "محاضرات",
    "subj.no_lectures": "لسه مارفعتش محاضرات في المادة دي.",
    "subj.pages": "{n} صفحة",
    "subj.delete": "امسح",
    "subj.delete_confirm": "تمسح \"{title}\"؟",

    "pay.unlock": "افتح المادة",
    "pay.price": "{price} جنيه",
    "pay.once": "دفعة واحدة للمادة، لمدة {months} شهور",
    "pay.choose": "اختار طريقة الدفع",
    "pay.vodafone_cash": "فودافون كاش",
    "pay.instapay": "إنستا باي",
    "pay.transfer_title": "حوّل {amount} جنيه عن طريق {method}",
    "pay.step1": "حوّل {amount} جنيه بالظبط على:",
    "pay.step1_link": "أو حوّل يدوي على:",
    "pay.copy": "انسخ",
    "pay.step2": "لو التطبيق بيسمح بملاحظة، اكتب فيها كود المرجع:",
    "pay.step3": "بعد ما تحوّل، اكتب البيانات دي:",
    "pay.sender": "الرقم أو العنوان اللي حوّلت منه",
    "pay.txn": "رقم العملية (من رسالة التأكيد)",
    "pay.receipt": "صورة الإيصال (اختياري، بتسرّع المراجعة)",
    "pay.submit": "ابعت التحويل",
    "pay.valid": "الطلب صالح 48 ساعة. المادة بتتفتح بعد ما نتأكد إن المبلغ وصل.",
    "pay.review_title": "بنراجع الدفع",
    "pay.review_body": "استلمنا بيانات التحويل للطلب {ref}، وهنفتحلك المادة خلال ساعات.",
    "pay.rejected": "الطلب اللي فات اترفض{reason}. تقدر تعمل طلب جديد.",
    "pay.expired": "الطلب اللي فات انتهى. اعمل طلب جديد.",
    "pay.pay_with": "ادفع بـ{method} من الموبايل",
    "pay.scan": "أو امسح الكود بكاميرا الموبايل لو فاتح من الكمبيوتر",

    "lesson.back": "المادة",
    "lesson.part": "الجزء",
    "lesson.part_opt": "{n}: صفحة {pages}",
    "lesson.sound_on": "الصوت شغال",
    "lesson.sound_off": "الصوت مقفول",
    "lesson.preparing": "مُعيد بيجهّز الشرح…",
    "lesson.retry": "جرّب تاني",
    "lesson.unlock": "افتح المادة",
    "lesson.meta": "{title} · الخطوة {step} من {total}",
    "lesson.source": "المصدر: صفحة {page}",
    "lesson.check_intro": "سؤال صغير كده قبل ما نكمل.",
    "lesson.done_intro": "كده خلصنا الجزء ده، برافو عليك.",
    "lesson.right": "صح، برافو. ",
    "lesson.wrong": "مش دي، بس ولا يهمك. ",
    "lesson.summary": "الخلاصة",
    "lesson.next_part": "الجزء اللي بعده",
    "lesson.all_done": "خلصت المحاضرة كلها.",
    "lesson.prev": "السابق",
    "lesson.next": "التالي",
    "lesson.to_check": "سؤال الفهم",
    "lesson.continue": "كمّل",
    "lesson.report": "الشرح ده غلط؟ بلّغنا",
    "lesson.reported": "شكرًا، هنراجعه.",
    "lesson.ai_voice": "مُعيد بالذكاء الاصطناعي · صوت مولّد",
    "lesson.nav": "التنقل في الشرح",
    "ask.title": "اسأل مُعيد",
    "ask.ph": "اسأل عن الجزء ده…",
    "ask.send": "اسأل",
    "ask.thinking": "بفكر…",
    "ask.not_found": "المعلومة دي مش موجودة في ملفاتك. ارفع محاضرة بتغطيها عشان أشرحها من مصدرك.",
    "ask.pages": "المصدر: صفحة {pages}",
    "ask.label": "سؤالك",

    "admin.title": "مراجعة المدفوعات",
    "admin.lead": "قبل ما تأكد: افتح رسايل فودافون كاش أو إنستا باي، واتأكد إن المبلغ ورقم العملية والرقم اللي حوّل منه مطابقين.",
    "admin.tab.submitted": "محتاجة مراجعة",
    "admin.tab.approved": "اتأكدت",
    "admin.tab.rejected": "اترفضت",
    "admin.empty": "مفيش طلبات هنا.",
    "admin.student": "الطالب",
    "admin.amount": "المبلغ",
    "admin.from": "من",
    "admin.txn": "رقم العملية",
    "admin.sent": "اتبعت",
    "admin.reason": "سبب الرفض",
    "admin.no_receipt": "مفيش صورة إيصال",
    "admin.approve": "تأكيد وفتح المادة",
    "admin.reject": "رفض",
    "admin.reject_prompt": "سبب الرفض (هيظهر للطالب):",
    "admin.reject_default": "المبلغ ما وصلش",
    "admin.approved_msg": "اتأكد {ref} واتفتحت المادة.",
    "admin.rejected_msg": "اترفض {ref}.",
    "admin.back": "رجوع",

    "device.other_device_active.title": "حسابك اتفتح على جهاز تاني",
    "device.other_device_active": "تم تسجيل خروجك من الجهاز ده عشان الحساب اتفتح على جهاز تاني. لو ده مش انت، غيّر كلمة المرور.",
    "device.device_taken.title": "الجهاز ده مرتبط بحساب تاني",
    "device.device_taken": "كل جهاز بيشتغل بحساب واحد بس. ادخل بالحساب المرتبط، أو تواصل معانا لو محتاج مساعدة.",
    "device.device_limit.title": "حسابك شغال على جهازين بالفعل",
    "device.device_limit": "ده أقصى عدد أجهزة للحساب. لو غيّرت جهازك، تواصل معانا وهنشيل القديم.",
    "device.ip_limit.title": "حسابات كتير من نفس الشبكة",
    "device.ip_limit": "اتعمل حسابات كتير من نفس الشبكة النهارده. جرّب بكرة، أو تواصل معانا لو محتاج مساعدة.",

    "err.daily_limit": "وصلت للحد اليومي. كمّل بكرة إن شاء الله.",
    "err.daily_upload_limit": "وصلت لأقصى عدد ملفات النهارده. جرّب بكرة.",
    "err.rate_limited": "فيه ضغط كبير دلوقتي. استنى دقيقة وجرّب تاني.",
    "err.upstream": "حصلت مشكلة صغيرة، جرّب تاني بعد شوية.",
    "err.bad_output": "الشرح طلع ناقص. دوس جرّب تاني.",
    "err.unauthorized": "لازم تسجّل دخول تاني.",
    "err.not_pdf": "لازم الملف يبقى PDF.",
    "err.too_big": "الملف أكبر من 30 ميجا.",
    "err.too_many_pages": "الملف فيه أكتر من 400 صفحة. قسّمه لملفات أصغر.",
    "err.no_text": "ما قدرتش أقرا أي كلام من الملف ده. غالبًا صفحاته متصورة، وده هيتدعم قريب.",
    "err.payment_required": "خلص أسبوع التجربة المجانية. افتح المادة عشان تكمّل الشرح.",
    "err.already_paid": "المادة دي مفتوحة بالفعل.",
    "err.too_many_open": "عندك طلبات دفع كتير مفتوحة. كمّل واحد منهم الأول.",
    "err.duplicate_txn": "رقم العملية ده اتستخدم قبل كده. اتأكد منه.",
    "err.bad_state": "الطلب ده اتراجع بالفعل أو انتهى.",
    "err.subject_limit": "وصلت لأقصى عدد مواد.",
    "err.bad_request": "فيه بيانات ناقصة أو غلط.",
    "err.forbidden": "الصفحة دي للأدمن بس.",
    "err.receipt_type": "صورة الإيصال لازم تبقى JPG أو PNG.",
    "err.not_found": "مش لاقي الحاجة دي.",
  },
  en: {
    "app.name": "Mo3ed",
    "nav.skip": "Skip to content",
    "nav.signout": "Sign out",
    "nav.admin": "Dashboard",
    "nav.demo": "Demo mode",
    "lang.switch": "Language",

    "auth.badge": "First week free",
    "auth.title": "Your lectures. At your pace.",
    "auth.lead": "Upload your lecture. Understand it step by step on the whiteboard.",
    "auth.google": "Continue with Google",
    "auth.facebook": "Continue with Facebook",
    "auth.or": "or use email",
    "auth.tab.signin": "Log in",
    "auth.tab.signup": "Sign up",
    "auth.email": "Email",
    "auth.email.ph": "Enter your email",
    "auth.password": "Password",
    "auth.password.ph": "Enter your password",
    "auth.password.hint": "8 characters or more.",
    "auth.show": "Show",
    "auth.hide": "Hide",
    "auth.forgot": "Forgot password?",
    "auth.submit.signin": "Start learning",
    "auth.submit.signup": "Create my account",
    "auth.wait": "One moment…",
    "auth.ai_note": "Your tutor is AI. Its voice is generated.",
    "auth.confirm_sent": "We sent you a confirmation email. Open it, tap the link, then log in.",
    "auth.bad_login": "Wrong email or password.",
    "auth.exists": "This email already has an account. Log in instead.",
    "auth.error": "Something went wrong. Try again.",
    "auth.demo": "Demo mode: any email and password work, and nothing is saved.",
    "auth.oauth_demo": "Google and Facebook sign-in work in the real version only.",
    "auth.reset_sent": "If this email has an account, you'll get a link to set a new password.",
    "auth.reset_title": "Choose a new password",
    "auth.reset_save": "Save password",
    "auth.reset_done": "Your password was changed.",
    "auth.forgot_title": "Get back into your account",
    "auth.forgot_lead": "Enter your email and we'll send you a link to set a new password.",
    "auth.forgot_send": "Send link",
    "auth.back": "Back to log in",
    "footer.terms": "Terms",
    "footer.privacy": "Privacy",
    "footer.ai": "AI use policy",
    "footer.contact": "Contact us",
    "legal.back": "Back",
    "legal.updated": "Last updated: {date}",
    "legal.contact": "Contact us",

    "onb.title": "Welcome to Mo3ed",
    "onb.lead": "Let's set up your study space.",
    "onb.name": "Your name",
    "onb.university": "University",
    "onb.faculty": "Faculty",
    "onb.faculty.ph": "e.g. Computer Science",
    "onb.year": "Study year",
    "onb.years": ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh"],
    "onb.go": "Let's start",
    "onb.note": "We use your study details to organize your subjects.",
    "onb.error": "Couldn't save your details. Try again.",

    "home.hello": "Hi {name}, ready to study?",
    "home.year": "Year {year}",
    "home.add.title": "Add a subject",
    "home.add.lead": "Add the subject and upload its lectures inside it. Your first week is completely free.",
    "home.add.ph": "e.g. Data Structures",
    "home.add.btn": "Add",
    "home.mine": "My subjects",
    "home.empty": "You haven't added any subjects yet.",
    "home.note": "Each subject has its own lectures and questions, from your own files.",
    "chip.open_until": "Unlocked until {date}",
    "chip.trial_days": "Free trial — {n} left",
    "chip.trial_ended": "Trial ended",
    "days.1": "1 day",
    "days.2": "2 days",
    "days.n": "{n} days",
    "loading": "Loading…",

    "subj.back": "My subjects",
    "subj.missing": "This subject doesn't exist.",
    "subj.paid": "Unlocked until {date}.",
    "subj.trial": "Free trial: {days} left, with full access.",
    "subj.ended": "Your trial ended. Unlock the subject to keep studying your lectures.",
    "subj.upload.title": "Drop a PDF here",
    "subj.upload.or": "or choose one from your device",
    "subj.upload.btn": "Choose PDF",
    "subj.upload.note": "The file is read on your device; we only keep the extracted text.",
    "subj.upload.progress": "Reading the file on your device…",
    "subj.weak": "Ready. {n} pages couldn't be read (probably images): {pages}.",
    "subj.lectures": "Lectures",
    "subj.no_lectures": "No lectures in this subject yet.",
    "subj.pages": "{n} pages",
    "subj.delete": "Delete",
    "subj.delete_confirm": "Delete \"{title}\"?",

    "pay.unlock": "Unlock the subject",
    "pay.price": "EGP {price}",
    "pay.once": "One payment for the subject, for {months} months",
    "pay.choose": "Choose a payment method",
    "pay.vodafone_cash": "Vodafone Cash",
    "pay.instapay": "InstaPay",
    "pay.transfer_title": "Transfer EGP {amount} with {method}",
    "pay.step1": "Transfer exactly EGP {amount} to:",
    "pay.step1_link": "or transfer manually to:",
    "pay.copy": "Copy",
    "pay.step2": "If the app allows a note, write the reference code:",
    "pay.step3": "After transferring, fill in:",
    "pay.sender": "Number or address you sent from",
    "pay.txn": "Transaction number (from the confirmation message)",
    "pay.receipt": "Receipt screenshot (optional, speeds up review)",
    "pay.submit": "Send transfer details",
    "pay.valid": "This request is valid for 48 hours. The subject unlocks once we confirm the money arrived.",
    "pay.review_title": "We're reviewing your payment",
    "pay.review_body": "We received the transfer details for {ref}. We'll unlock the subject within hours.",
    "pay.rejected": "Your last request was rejected{reason}. You can make a new one.",
    "pay.expired": "Your last request expired. Make a new one.",
    "pay.pay_with": "Pay with {method} on your phone",
    "pay.scan": "or scan the code with your phone camera",

    "lesson.back": "Back to subject",
    "lesson.part": "Part",
    "lesson.part_opt": "{n}: page {pages}",
    "lesson.sound_on": "Sound on",
    "lesson.sound_off": "Sound off",
    "lesson.preparing": "Your tutor is preparing the explanation…",
    "lesson.retry": "Try again",
    "lesson.unlock": "Unlock the subject",
    "lesson.meta": "{title} · Step {step} of {total}",
    "lesson.source": "Source: page {page}",
    "lesson.check_intro": "A quick question before we continue.",
    "lesson.done_intro": "That's this part done. Well done!",
    "lesson.right": "Correct! ",
    "lesson.wrong": "Not quite — no worries. ",
    "lesson.summary": "Summary",
    "lesson.next_part": "Next part",
    "lesson.all_done": "You finished the whole lecture.",
    "lesson.prev": "Previous",
    "lesson.next": "Next",
    "lesson.to_check": "Check question",
    "lesson.continue": "Continue",
    "lesson.report": "Report a mistake",
    "lesson.reported": "Thanks, we'll review it.",
    "lesson.ai_voice": "AI tutor · Generated voice",
    "lesson.nav": "Lesson navigation",
    "ask.title": "Ask your tutor",
    "ask.ph": "Ask about this part…",
    "ask.send": "Ask",
    "ask.thinking": "Thinking…",
    "ask.not_found": "I couldn't find this in your material. Upload a lecture that covers it.",
    "ask.pages": "Source: page {pages}",
    "ask.label": "Your question",

    "admin.title": "Payment review",
    "admin.lead": "Before confirming, check your Vodafone Cash or InstaPay messages: amount, transaction number and sender must match.",
    "admin.tab.submitted": "Needs review",
    "admin.tab.approved": "Confirmed",
    "admin.tab.rejected": "Rejected",
    "admin.empty": "No requests here.",
    "admin.student": "Student",
    "admin.amount": "Amount",
    "admin.from": "From",
    "admin.txn": "Transaction",
    "admin.sent": "Sent",
    "admin.reason": "Reason",
    "admin.no_receipt": "No receipt image",
    "admin.approve": "Confirm & unlock",
    "admin.reject": "Reject",
    "admin.reject_prompt": "Rejection reason (shown to the student):",
    "admin.reject_default": "The money didn't arrive",
    "admin.approved_msg": "{ref} confirmed and unlocked.",
    "admin.rejected_msg": "{ref} rejected.",
    "admin.back": "Back",

    "device.other_device_active.title": "Your account was opened on another device",
    "device.other_device_active": "You were signed out here because the account was opened on another device. If that wasn't you, change your password.",
    "device.device_taken.title": "This device is linked to another account",
    "device.device_taken": "Each device works with one account only. Log in with the linked account, or contact us if you need help.",
    "device.device_limit.title": "Your account is already on two devices",
    "device.device_limit": "That's the device limit. If you changed your device, contact us and we'll remove the old one.",
    "device.ip_limit.title": "Too many accounts from this network",
    "device.ip_limit": "Too many accounts were created from this network today. Try tomorrow, or contact us if you need help.",

    "err.daily_limit": "You reached today's limit. Continue tomorrow.",
    "err.daily_upload_limit": "You reached today's upload limit. Try tomorrow.",
    "err.rate_limited": "We're busy right now. Wait a minute and try again.",
    "err.upstream": "Something went wrong. Try again shortly.",
    "err.bad_output": "The explanation came back incomplete. Try again.",
    "err.unauthorized": "Please log in again.",
    "err.not_pdf": "The file must be a PDF.",
    "err.too_big": "The file is larger than 30 MB.",
    "err.too_many_pages": "The file has more than 400 pages. Split it into smaller files.",
    "err.no_text": "Couldn't read any text from this file. Its pages are probably images; that's coming soon.",
    "err.payment_required": "Your free week ended. Unlock the subject to keep going.",
    "err.already_paid": "This subject is already unlocked.",
    "err.too_many_open": "You have too many open payment requests. Finish one first.",
    "err.duplicate_txn": "This transaction number was already used. Please check it.",
    "err.bad_state": "This request was already reviewed or expired.",
    "err.subject_limit": "You reached the maximum number of subjects.",
    "err.bad_request": "Some details are missing or wrong.",
    "err.forbidden": "This page is for admins only.",
    "err.receipt_type": "The receipt must be a JPG or PNG image.",
    "err.not_found": "Couldn't find that.",
  },
};


Object.assign(DICT.ar, {
"err.bad_code": "الكود ده مش صح أو المادة اتقفلت. اتأكد منه مع الدكتور.",
"err.no_lectures": "لسه مفيش محاضرات في المادة دي.",
"nav.teach": "لوحة الدكتور",
"nav.review": "المراجعة",
"cat.title": "مواد جاهزة",
"cat.title_fit": "مواد جاهزة لكليتك",
"cat.lead": "المحاضرات مرفوعة خلاص. دوس على المادة وابدأ ذاكر على طول من غير ما ترفع حاجة.",
"cat.all": "كل المواد ({n})",
"cat.less": "اللي تناسبني بس",
"cat.search": "دوّر باسم المادة أو الكلية",
"cat.none": "مفيش مواد بالاسم ده.",
"cat.lectures": "{n} محاضرة",
"cat.start": "ابدأ",
"cat.added": "عندك",
"cat.admin_title": "المواد الجاهزة",
"cat.admin_lead": "انشر الكورس ده كمادة جاهزة، وهيظهر للطلبة في نفس الجامعة والكلية والسنة في الأول.",
"cat.published": "منشورة",
"cat.hidden": "مش منشورة",
"cat.year": "السنة الدراسية",
"cat.publish": "انشرها",
"cat.save": "احفظ السنة",
"cat.unpublish": "شيلها من المواد الجاهزة",
"cat.need_year": "اختار السنة الدراسية الأول.",
"join.title": "عندك كود من الدكتور؟",
"join.ph": "مثلاً: A1B2C3D4",
"join.btn": "انضم",
"join.lead": "الدكتور بيرفع المحاضرات، وانت بتلاقيها هنا على طول.",
"home.review": "عندك {n} مراجعة النهارده. خمس دقايق بيثبتوا اللي ذاكرته.",
"home.review_btn": "ابدأ المراجعة",
"subj.from_doctor": "محاضرات المادة دي بيرفعها الدكتور، وهتظهرلك هنا أول ما تتنزل.",
"exam.title": "وضع الامتحان",
"exam.lead": "الصق امتحان قديم للمادة، ومعيد هيعملك أسئلة بنفس أسلوبه من محاضراتك.",
"exam.name": "اسم الامتحان",
"exam.name_ph": "مثلاً: ميدترم 2025",
"exam.body": "نص الامتحان القديم",
"exam.body_ph": "الصق الأسئلة هنا…",
"exam.save": "احفظ الامتحان",
"exam.practice": "اتمرّن عليه",
"exam.delete": "امسح",
"exam.preparing": "بحضّر أسئلة شبه الامتحان…",
"exam.score": "جبت {right} من {total}",
"exam.again": "أسئلة جديدة",
"exam.close": "اقفل",
"exam.page": "الإجابة في صفحة {page}",
"exam.none": "لسه مضفتش امتحانات قديمة.",
"lesson.predict_title": "قبل ما نبدأ: توقّع الإجابة",
"lesson.predict_lead": "مش مهم تعرف. التوقّع بيخلّي دماغك تركز في الشرح.",
"lesson.predict_skip": "تخطّى",
"lesson.predict_after": "توقّعك اتسجّل. يلا نشوف الشرح.",
"lesson.hint": "عايز تلميح؟",
"lesson.hint1": "الإجابة في صفحة {page}.",
"lesson.hint2": "الاختيار ده أكيد غلط: «{opt}».",
"lesson.hint3": "افتكر الخطوة دي: {say}",
"lesson.explain_title": "اشرحها بكلامك",
"lesson.explain_lead": "اكتب في سطرين أو تلاتة إنت فهمت إيه. اللي بيشرح بيفهم أكتر.",
"lesson.explain_ph": "اكتب شرحك هنا…",
"lesson.explain_send": "قيّم شرحي",
"lesson.explain_skip": "بعدين",
"lesson.explain_score": "فهمك: {score}%",
"lesson.explain_good": "اللي فهمته صح",
"lesson.explain_missing": "اللي ناقص",
"lesson.explain_wait": "معيد بيقرا شرحك…",
"review.title": "مراجعة النهارده",
"review.empty": "مفيش مراجعات النهارده. برافو عليك!",
"review.of": "سؤال {i} من {n}",
"review.next": "اللي بعده",
"review.done": "خلّصت المراجعة. هنرجعلك بالأسئلة دي تاني في الوقت المناسب.",
"teach.title": "لوحة الدكتور",
"teach.lead": "اعمل مادة، ارفع محاضراتك مرة واحدة، وابعت الكود لطلبتك.",
"teach.new": "مادة جديدة",
"teach.name": "اسم المادة",
"teach.university": "الجامعة",
"teach.faculty": "الكلية",
"teach.create": "اعمل المادة",
"teach.code": "كود الانضمام",
"teach.copy": "انسخ",
"teach.copied": "اتنسخ ✓",
"teach.open": "افتح",
"teach.closed": "مقفولة",
"teach.close": "اقفل الانضمام",
"teach.reopen": "افتح الانضمام",
"teach.lectures": "المحاضرات",
"teach.upload": "ارفع محاضرة PDF",
"teach.report": "تقرير المادة",
"teach.members": "الطلبة",
"teach.paid": "مشتركين",
"teach.active": "نشطين آخر 7 أيام",
"teach.lessons": "دروس خلصت",
"teach.accuracy": "نسبة الإجابات الصح",
"teach.due": "نصيب الجامعة المستحق",
"teach.egp": "{n} جنيه",
"teach.per_lecture": "لكل محاضرة",
"teach.none": "لسه معملتش مواد.",
"teach.not_teacher": "اللوحة دي للدكاترة. كلّمنا عشان نفعّلها لحسابك.",
"teach.back": "كل المواد",
"admin.students": "الطلبة والأجهزة",
"admin.email_ph": "إيميل الطالب",
"admin.search": "دوّر",
"admin.no_student": "مفيش حساب بالإيميل ده.",
"admin.devices": "الأجهزة",
"admin.remove_device": "امسح الجهاز",
"admin.reset_session": "اخرج من الجهاز الحالي",
"admin.teacher_on": "فعّل لوحة الدكتور",
"admin.teacher_off": "شيل لوحة الدكتور",
"admin.done": "تمام ✓",
"admin.last_seen": "آخر ظهور",
"admin.blocked": "الحساب متوقف: {r}",
"admin.payments": "المدفوعات"
});
Object.assign(DICT.en, {
"err.bad_code": "This code is wrong or the course is closed. Check it with your professor.",
"err.no_lectures": "No lectures in this subject yet.",
"nav.teach": "Professor dashboard",
"nav.review": "Review",
"cat.title": "Ready-made subjects",
"cat.title_fit": "Ready-made subjects for your faculty",
"cat.lead": "The lectures are already uploaded. Tap a subject and start studying without uploading anything.",
"cat.all": "All subjects ({n})",
"cat.less": "Only my matches",
"cat.search": "Search by subject or faculty",
"cat.none": "No subjects match that.",
"cat.lectures": "{n} lectures",
"cat.start": "Start",
"cat.added": "Added",
"cat.admin_title": "Ready-made subjects",
"cat.admin_lead": "Publish this course as a ready-made subject. Students at the same university, faculty and year see it first.",
"cat.published": "Published",
"cat.hidden": "Not published",
"cat.year": "Study year",
"cat.publish": "Publish",
"cat.save": "Save year",
"cat.unpublish": "Remove from ready-made subjects",
"cat.need_year": "Pick the study year first.",
"join.title": "Got a code from your professor?",
"join.ph": "e.g. A1B2C3D4",
"join.btn": "Join",
"join.lead": "Your professor uploads the lectures; you'll find them here.",
"home.review": "You have {n} reviews today. Five minutes locks in what you studied.",
"home.review_btn": "Start review",
"subj.from_doctor": "Lectures for this subject are uploaded by your professor and appear here as soon as they're added.",
"exam.title": "Exam mode",
"exam.lead": "Paste an old exam and Mo3ed makes new questions in the same style from your lectures.",
"exam.name": "Exam name",
"exam.name_ph": "e.g. Midterm 2025",
"exam.body": "Old exam text",
"exam.body_ph": "Paste the questions here…",
"exam.save": "Save exam",
"exam.practice": "Practice",
"exam.delete": "Delete",
"exam.preparing": "Preparing exam-style questions…",
"exam.score": "You got {right} of {total}",
"exam.again": "New questions",
"exam.close": "Close",
"exam.page": "Answer on page {page}",
"exam.none": "No old exams added yet.",
"lesson.predict_title": "Before we start: predict the answer",
"lesson.predict_lead": "It's fine not to know. Predicting makes your brain focus on the explanation.",
"lesson.predict_skip": "Skip",
"lesson.predict_after": "Prediction saved. Let's see the explanation.",
"lesson.hint": "Need a hint?",
"lesson.hint1": "The answer is on page {page}.",
"lesson.hint2": "This option is definitely wrong: “{opt}”.",
"lesson.hint3": "Remember this step: {say}",
"lesson.explain_title": "Explain it in your own words",
"lesson.explain_lead": "Write two or three lines about what you understood. Explaining is how you really learn.",
"lesson.explain_ph": "Write your explanation…",
"lesson.explain_send": "Check my explanation",
"lesson.explain_skip": "Later",
"lesson.explain_score": "Understanding: {score}%",
"lesson.explain_good": "What you got right",
"lesson.explain_missing": "What's missing",
"lesson.explain_wait": "Mo3ed is reading your explanation…",
"review.title": "Today's review",
"review.empty": "No reviews today. Well done!",
"review.of": "Question {i} of {n}",
"review.next": "Next",
"review.done": "Review done. These questions will come back at the right time.",
"teach.title": "Professor dashboard",
"teach.lead": "Create a course, upload your lectures once, and share the code with your students.",
"teach.new": "New course",
"teach.name": "Course name",
"teach.university": "University",
"teach.faculty": "Faculty",
"teach.create": "Create course",
"teach.code": "Join code",
"teach.copy": "Copy",
"teach.copied": "Copied ✓",
"teach.open": "Open",
"teach.closed": "Closed",
"teach.close": "Close joining",
"teach.reopen": "Reopen joining",
"teach.lectures": "Lectures",
"teach.upload": "Upload a PDF lecture",
"teach.report": "Course report",
"teach.members": "Students",
"teach.paid": "Subscribed",
"teach.active": "Active (7 days)",
"teach.lessons": "Lessons completed",
"teach.accuracy": "Correct answers",
"teach.due": "University share due",
"teach.egp": "EGP {n}",
"teach.per_lecture": "Per lecture",
"teach.none": "No courses yet.",
"teach.not_teacher": "This dashboard is for professors. Contact us to enable it for your account.",
"teach.back": "All courses",
"admin.students": "Students & devices",
"admin.email_ph": "Student email",
"admin.search": "Search",
"admin.no_student": "No account with this email.",
"admin.devices": "Devices",
"admin.remove_device": "Remove device",
"admin.reset_session": "Sign out current device",
"admin.teacher_on": "Enable professor dashboard",
"admin.teacher_off": "Remove professor dashboard",
"admin.done": "Done ✓",
"admin.last_seen": "Last seen",
"admin.blocked": "Account blocked: {r}",
"admin.payments": "Payments"
});

Object.assign(DICT.ar, {"teach.join_open":"الانضمام مفتوح","teach.join_closed":"الانضمام مقفول","teach.share_hint": "ابعت الكود لطلبتك علشان ينضموا للمادة.", "teach.daily_active": "الطلبة النشطين يوميًا", "teach.last30": "آخر 30 يوم", "teach.students_axis": "عدد الطلبة", "teach.accuracy_per": "نسبة الإجابات الصح لكل محاضرة", "teach.lecture_n": "محاضرة {n}", "teach.needs_review": "محتاجة مراجعة", "teach.col_title": "عنوان المحاضرة", "teach.col_pages": "الصفحات", "teach.col_acc": "الدقة", "teach.col_date": "تاريخ الرفع", "teach.total": "الإجمالي", "teach.insight_title": "ملاحظة من مُعيد", "teach.insight": "الطلبة بيغلطوا أكتر في محاضرة {n} ({title}) — نسبة الصح {acc}%. ممكن تشرحها تاني في السكشن.", "owner.morning": "صباح الخير يا {name}", "owner.evening": "مساء الخير يا {name}", "owner.pending_banner": "عندك {n} طلبات دفع مستنية مراجعة.", "owner.sections": "أقسام اللوحة", "owner.payments": "المدفوعات", "owner.students": "الطلبة", "owner.universities": "الجامعات", "owner.range": "الفترة", "owner.last_days": "آخر {n} يوم", "owner.revenue": "دخل الفترة", "owner.new_subs": "مشتركين جداد", "owner.trial_now": "طلاب في الأسبوع المجاني", "owner.conversion": "التحويل من التجربة للاشتراك", "owner.ai_cost": "تكلفة الـ AI", "owner.estimate": "تقديرية من عدد الدروس والأسئلة", "owner.net": "صافي الربح", "owner.net_note": "بعد تكلفة الـ AI وحصة الجامعات", "owner.vs_prev": "مقارنة بالفترة اللي فاتت", "owner.revenue_vs_ai": "الدخل وتكلفة الذكاء الاصطناعي", "owner.egp_day": "جنيه / اليوم", "owner.revenue_line": "الدخل", "owner.ai_line": "تكلفة الـ AI", "owner.funnel": "رحلة الطالب للاشتراك", "owner.f_signed": "سجّلوا", "owner.f_started": "بدأوا درس", "owner.f_trial": "خلصوا الأسبوع المجاني", "owner.f_subscribed": "اشتركوا", "owner.f_note": "من اللي خلصوا التجربة اشترك {pct}% ({a}/{b})", "owner.pending": "طلبات الدفع", "owner.subject": "المادة", "owner.method": "الطريقة", "owner.receipt": "الإيصال", "owner.action": "الإجراء", "owner.due": "المستحق", "owner.status": "الحالة", "owner.active": "نشطة", "owner.paused": "متوقفة", "owner.none": "لسه مفيش بيانات.", "owner.top_subjects": "أكتر المواد استخدامًا", "owner.lessons_week": "دروس الأسبوع", "owner.health": "صحة المنصة", "owner.ai_today": "طلبات AI النهارده", "owner.ai_today_note": "دروس + أسئلة", "owner.lessons_today": "دروس النهارده", "owner.db": "قاعدة البيانات", "owner.storage": "تخزين الإيصالات", "owner.alerts": "تنبيهات", "owner.a_ip": "{n} أكونتات اتمنعت من نفس الـ IP النهارده", "owner.a_pending": "{n} طلبات دفع مستنية أكتر من 24 ساعة", "owner.a_weak": "محاضرة «{title}» في {course} نسبة الصح فيها {acc}%", "owner.a_none": "مفيش تنبيهات. كله تمام."});
Object.assign(DICT.en, {"teach.join_open":"Joining open","teach.join_closed":"Joining closed","teach.share_hint": "Send the code to your students so they can join.", "teach.daily_active": "Daily active students", "teach.last30": "Last 30 days", "teach.students_axis": "Students", "teach.accuracy_per": "Correct-answer rate per lecture", "teach.lecture_n": "Lecture {n}", "teach.needs_review": "Needs review", "teach.col_title": "Lecture title", "teach.col_pages": "Pages", "teach.col_acc": "Accuracy", "teach.col_date": "Uploaded", "teach.total": "Total", "teach.insight_title": "Note from Mo3ed", "teach.insight": "Students struggle most with lecture {n} ({title}) — {acc}% correct. Consider revisiting it in the section.", "owner.morning": "Good morning, {name}", "owner.evening": "Good evening, {name}", "owner.pending_banner": "You have {n} payment requests waiting for review.", "owner.sections": "Dashboard sections", "owner.payments": "Payments", "owner.students": "Students", "owner.universities": "Universities", "owner.range": "Period", "owner.last_days": "Last {n} days", "owner.revenue": "Revenue", "owner.new_subs": "New subscribers", "owner.trial_now": "Students on free week", "owner.conversion": "Trial → paid conversion", "owner.ai_cost": "AI cost", "owner.estimate": "Estimated from lessons and questions", "owner.net": "Net profit", "owner.net_note": "After AI cost and university shares", "owner.vs_prev": "vs previous period", "owner.revenue_vs_ai": "Revenue and AI cost", "owner.egp_day": "EGP / day", "owner.revenue_line": "Revenue", "owner.ai_line": "AI cost", "owner.funnel": "Student journey to subscription", "owner.f_signed": "Signed up", "owner.f_started": "Started a lesson", "owner.f_trial": "Finished free week", "owner.f_subscribed": "Subscribed", "owner.f_note": "{pct}% of those who finished the trial subscribed ({a}/{b})", "owner.pending": "Payment requests", "owner.subject": "Subject", "owner.method": "Method", "owner.receipt": "Receipt", "owner.action": "Action", "owner.due": "Due", "owner.status": "Status", "owner.active": "Active", "owner.paused": "Paused", "owner.none": "No data yet.", "owner.top_subjects": "Most used subjects", "owner.lessons_week": "Lessons this week", "owner.health": "Platform health", "owner.ai_today": "AI requests today", "owner.ai_today_note": "Lessons + questions", "owner.lessons_today": "Lessons today", "owner.db": "Database", "owner.storage": "Receipt storage", "owner.alerts": "Alerts", "owner.a_ip": "{n} accounts blocked from the same IP today", "owner.a_pending": "{n} payment requests waiting over 24 hours", "owner.a_weak": "Lecture “{title}” in {course} has {acc}% correct answers", "owner.a_none": "No alerts. All good."});

Object.assign(DICT.ar, {"coach.upcoming": "امتحاناتك الجاية", "coach.course_exams": "امتحانات المادة", "coach.add": "أضف امتحان", "coach.lead": "حدد الكويز أو الميد وإيه اللي الدكتور محدده، ومعيد هيعملك خطة مذاكرة يوم بيوم.", "coach.prof_lead": "حدد امتحانات المادة والمحاضرات المقررة، وهتظهر لكل طلبتك عشان يعملوا خطتهم.", "coach.kind": "النوع", "coach.title": "العنوان", "coach.title_ph": "مثلاً: ميدترم Data Structures", "coach.date": "التاريخ", "coach.scope": "المحاضرات المقررة", "coach.scope_hint": "لو ماخترتش، هنعتبر كل المحاضرات مقررة.", "coach.note": "الدكتور قال نركز على إيه؟", "coach.note_ph": "مثلاً: Hash Tables مهمة، وهيجي سؤال على collisions…", "coach.save": "احفظ", "coach.none": "مفيش امتحانات جاية متسجّلة.", "coach.days": "يوم", "coach.n_lectures": "{n} محاضرات", "coach.from_doctor": "من الدكتور", "coach.plan_btn": "خطة مذاكرة", "coach.delete_confirm": "تمسح «{title}»؟ الخطة بتاعته هتتمسح كمان.", "coach.plan_title": "خطة: {title}", "coach.days_left": "باقي {n} يوم", "coach.minutes": "وقتك في اليوم", "coach.min_n": "{n} دقيقة", "coach.make": "اعمل الخطة", "coach.remake": "حدّث الخطة", "coach.thinking": "معيد بيخطط…", "coach.agent_working": "معيد بيشوف الامتحان، وبيحلل نقط ضعفك، وبيرتب الأيام. ده بياخد لحد دقيقة.", "coach.doctor_said": "الدكتور قال", "coach.strategy": "خطة معيد", "coach.focus": "ركّز على", "coach.weak": "نقط ضعفك", "coach.by_agent": "الخطة دي عملها الـ Agent في {steps} خطوات.", "coach.by_fallback": "الخطة دي متعملة بالترتيب الأساسي لأن الـ AI ماكانش متاح.", "coach.empty": "لسه مفيش خطة. اختار وقتك في اليوم ودوس «اعمل الخطة».", "coach.progress": "خلّصت {done} من {total} مهمة", "coach.today": "النهارده", "coach.mark_done": "خلصت المهمة دي", "coach.start": "ابدأ", "coach.today_banner": "عندك {n} مهام في خطتك النهارده (حوالي {m} دقيقة).", "coach.open_plan": "افتح الخطة", "coach.k.quiz": "كويز", "coach.k.midterm": "ميدترم", "coach.k.final": "فاينال", "coach.k.practical": "عملي", "coach.k.other": "تاني", "coach.t.study": "مذاكرة", "coach.t.practice": "تدريب", "coach.t.review": "مراجعة", "coach.t.weakness": "نقطة ضعف", "coach.t.mock": "امتحان تجريبي", "coach.t.rest": "راحة", "err.past_date": "تاريخ الامتحان عدّى."});
Object.assign(DICT.en, {"coach.upcoming": "Your upcoming exams", "coach.course_exams": "Course exams", "coach.add": "Add exam", "coach.lead": "Set your quiz or midterm and what the professor said to focus on, and Mo3ed builds a day-by-day study plan.", "coach.prof_lead": "Set course exams and the lectures in scope; all your students will see them and plan around them.", "coach.kind": "Type", "coach.title": "Title", "coach.title_ph": "e.g. Data Structures midterm", "coach.date": "Date", "coach.scope": "Lectures in scope", "coach.scope_hint": "Leave empty to include all lectures.", "coach.note": "What did the professor say to focus on?", "coach.note_ph": "e.g. Hash tables matter; expect a collisions question…", "coach.save": "Save", "coach.none": "No upcoming exams yet.", "coach.days": "days", "coach.n_lectures": "{n} lectures", "coach.from_doctor": "From professor", "coach.plan_btn": "Study plan", "coach.delete_confirm": "Delete “{title}”? Its plan will be deleted too.", "coach.plan_title": "Plan: {title}", "coach.days_left": "{n} days left", "coach.minutes": "Time per day", "coach.min_n": "{n} min", "coach.make": "Build plan", "coach.remake": "Rebuild plan", "coach.thinking": "Planning…", "coach.agent_working": "Mo3ed is reading the exam, analysing your weak spots and arranging the days. This can take up to a minute.", "coach.doctor_said": "Professor's note", "coach.strategy": "Mo3ed's strategy", "coach.focus": "Focus on", "coach.weak": "Your weak spots", "coach.by_agent": "Built by the agent in {steps} steps.", "coach.by_fallback": "Built with the basic planner because the AI wasn't available.", "coach.empty": "No plan yet. Pick your daily time and press “Build plan”.", "coach.progress": "{done} of {total} tasks done", "coach.today": "Today", "coach.mark_done": "Mark task done", "coach.start": "Start", "coach.today_banner": "You have {n} tasks in your plan today (about {m} min).", "coach.open_plan": "Open plan", "coach.k.quiz": "Quiz", "coach.k.midterm": "Midterm", "coach.k.final": "Final", "coach.k.practical": "Practical", "coach.k.other": "Other", "coach.t.study": "Study", "coach.t.practice": "Practice", "coach.t.review": "Review", "coach.t.weakness": "Weak spot", "coach.t.mock": "Mock exam", "coach.t.rest": "Rest", "err.past_date": "This exam date has passed."});

Object.assign(DICT.ar, {"subj.upload.title": "اسحب المحاضرة هنا (PDF أو صور)", "subj.upload.btn": "اختار PDF أو صور", "subj.photos_title": "صور محاضرة {date}", "subj.ocr_done": "قريت {n} صفحة متصورة. لو فيه صفحة مش واضحة، صوّرها تاني في نور كويس.", "err.not_pdf": "لازم الملف يبقى PDF أو صور.", "err.no_text": "ما قدرتش أقرا كلام من الملف ده. جرّب تصوّر الصفحات في نور كويس ومن غير ميل.", "err.bad_image": "الصورة دي مش مدعومة. جرّب صورة JPG أو PNG.", "err.bad_share_code": "كود المحاضرة ده مش صح، أو صاحبها وقف المشاركة.", "err.already_added": "المحاضرة دي موجودة عندك في المادة دي.", "share.btn": "شارك", "share.confirm": "تشارك «{title}» مع زمايلك؟ أي حد معاه الكود هياخد نسخة منها في مادته.", "share.code": "كود المشاركة", "share.copy": "انسخ", "share.stop": "وقّف المشاركة", "share.have_code": "معاك كود محاضرة من زميلك؟", "share.add": "ضيفها", "snap.title": "صوّر مسألة واسأل مُعيد", "snap.lead": "الدكتور حل مسألة على السبورة ومش فاهمها؟ صوّرها، ومُعيد يشرحهالك خطوة بخطوة.", "snap.pick": "صوّر أو اختار صورة", "snap.change": "غيّر الصورة", "snap.preview_alt": "صورة المسألة", "snap.question": "عايز تسأل عن إيه؟ (اختياري)", "snap.question_ph": "مثلاً: مش فاهم الخطوة التانية", "snap.ask": "اشرحهالي", "snap.thinking": "مُعيد بيقرا المسألة…", "snap.unclear": "الصورة مش واضحة كلها، فممكن يكون فيه جزء اتقرا غلط. صوّرها تاني لو الشرح مش منطقي.", "snap.problem": "المسألة", "snap.answer": "الإجابة", "snap.check": "اختبر نفسك", "snap.show": "اظهر الإجابة", "snap.note": "الشرح ده من مُعيد بالذكاء الاصطناعي، راجعه مع اللي الدكتور قاله.", "coach.missing": "محاضرات ناقصة", "coach.missing_hint": "ارفع المحاضرات دي من صفحة المادة (PDF أو صور)، وبعدين حدّث الخطة."});
Object.assign(DICT.en, {"subj.upload.title": "Drop a lecture here (PDF or photos)", "subj.upload.btn": "Choose PDF or photos", "subj.photos_title": "Lecture photos {date}", "subj.ocr_done": "Read {n} photographed pages. If a page is unclear, retake it in good light.", "err.not_pdf": "The file must be a PDF or photos.", "err.no_text": "Couldn't read text from this file. Try photographing the pages in good light, straight on.", "err.bad_image": "This image isn't supported. Try a JPG or PNG.", "err.bad_share_code": "This lecture code is wrong, or its owner stopped sharing.", "err.already_added": "You already have this lecture in this subject.", "share.btn": "Share", "share.confirm": "Share “{title}” with classmates? Anyone with the code gets a copy in their subject.", "share.code": "Share code", "share.copy": "Copy", "share.stop": "Stop sharing", "share.have_code": "Got a lecture code from a classmate?", "share.add": "Add it", "snap.title": "Snap a problem, ask Mo3ed", "snap.lead": "Didn't get a problem the professor solved on the board? Photograph it and Mo3ed explains it step by step.", "snap.pick": "Take or choose a photo", "snap.change": "Change photo", "snap.preview_alt": "Photo of the problem", "snap.question": "What do you want to ask? (optional)", "snap.question_ph": "e.g. I don't get the second step", "snap.ask": "Explain it", "snap.thinking": "Reading the problem…", "snap.unclear": "Parts of the photo aren't clear, so something may be misread. Retake it if the explanation doesn't make sense.", "snap.problem": "Problem", "snap.answer": "Answer", "snap.check": "Test yourself", "snap.show": "Show answer", "snap.note": "This explanation is AI-generated; check it against what your professor said.", "coach.missing": "Missing lectures", "coach.missing_hint": "Upload these from the subject page (PDF or photos), then rebuild the plan."});

Object.assign(DICT.ar, {"subj.upload.note": "الـ PDF بيتقري على جهازك. الصفحات المتصوّرة اللي مش واضحة بس بتتبعت لمُعيد يقراها ومبتتحفظش، وبنحفظ النص بس.", "admin.table": "جدول، اسحبه بالأسهم لو مش ظاهر كله"});
Object.assign(DICT.en, {"subj.upload.note": "PDFs are read on your device. Only unclear photographed pages are sent to Mo3ed to read and aren't stored; we keep the text only.", "admin.table": "Table — scroll with arrow keys if it doesn't fit"});

Object.assign(DICT.ar, {"device.oauth_failed.title": "ماقدرناش ندخّلك بجوجل", "device.oauth_failed": "حصلت مشكلة وإحنا بنكمّل الدخول بحساب جوجل. جرّب تاني بعد شوية، أو ادخل بالإيميل وكلمة المرور."});
Object.assign(DICT.en, {"device.oauth_failed.title": "We couldn't sign you in with Google", "device.oauth_failed": "Something went wrong finishing the Google sign-in. Try again shortly, or use your email and password."});

Object.assign(DICT.ar, {"prof.title": "حسابي", "prof.edit": "عدّل حسابك وصورتك", "prof.save": "احفظ", "prof.saved": "اتحفظ.", "prof.photo_pick": "اختار صورة", "prof.photo_remove": "شيل الصورة", "prof.photo_hint": "صورتك بتظهر ليك انت بس.", "prof.choose": "اختار…", "prof.other": "حاجة تانية (اكتبها)", "prof.uni_other": "اكتب اسم جامعتك", "prof.fac_other": "اكتب اسم كليتك", "prof.unis_public": "جامعات حكومية", "prof.unis_national": "جامعات أهلية", "prof.unis_private": "جامعات خاصة ودولية", "home.stat_subjects": "مواد", "home.stat_today": "مهام النهارده", "home.stat_review": "مراجعات مستنياك", "how.title": "تبدأ إزاي؟", "how.s1": "ضيف المادة", "how.s1d": "اكتب اسمها في «ضيف مادة»، أو ادخل بكود الدكتور لو معاك.", "how.s2": "ارفع المحاضرة", "how.s2d": "PDF أو صور من موبايلك، حتى لو متصوّرة من السبورة.", "how.s3": "مُعيد يشرحلك", "how.s3d": "شرح خطوة بخطوة، وأسئلة، وخطة مذاكرة لحد الامتحان.", "subj.upload.title_phone": "ارفع المحاضرة من موبايلك", "subj.upload.camera": "صوّر المحاضرة"});
Object.assign(DICT.en, {"prof.title": "My account", "prof.edit": "Edit your account and photo", "prof.save": "Save", "prof.saved": "Saved.", "prof.photo_pick": "Choose a photo", "prof.photo_remove": "Remove photo", "prof.photo_hint": "Only you can see your photo.", "prof.choose": "Choose…", "prof.other": "Other (type it)", "prof.uni_other": "Type your university", "prof.fac_other": "Type your faculty", "prof.unis_public": "Public universities", "prof.unis_national": "National (ahleya) universities", "prof.unis_private": "Private & international", "home.stat_subjects": "Subjects", "home.stat_today": "Tasks today", "home.stat_review": "Reviews due", "how.title": "How to start", "how.s1": "Add the subject", "how.s1d": "Type its name in “Add subject”, or join with your professor's code.", "how.s2": "Upload the lecture", "how.s2d": "PDF or photos from your phone, even shots of the board.", "how.s3": "Mo3ed explains it", "how.s3d": "Step-by-step lessons, questions, and a study plan until the exam.", "subj.upload.title_phone": "Upload the lecture from your phone", "subj.upload.camera": "Photograph the lecture"});

Object.assign(DICT.ar, {"home.add.need_name": "اكتب اسم المادة في الخانة الأول، وبعدين دوس «ضيف».", "join.need_code": "اكتب الكود اللي الدكتور إداهولك الأول."});
Object.assign(DICT.en, {"home.add.need_name": "Type the subject's name in the box first, then press “Add”.", "join.need_code": "Type the code your professor gave you first."});

Object.assign(DICT.ar, {"up.btn": "ارفع محاضرة", "up.files": "ارفع PDF أو صور", "up.camera": "صوّر المحاضرة", "up.snap": "صوّر مسألة واسأل مُعيد", "up.join": "انضم بكود الدكتور", "up.which": "المحاضرة دي لأنهي مادة؟", "up.new": "مادة جديدة", "up.new_name": "اسم المادة الجديدة", "up.n_photos": "{n} صور", "up.cancel": "إلغاء", "up.go": "ارفع"});
Object.assign(DICT.en, {"up.btn": "Upload a lecture", "up.files": "Upload PDF or photos", "up.camera": "Photograph the lecture", "up.snap": "Snap a problem, ask Mo3ed", "up.join": "Join with a professor's code", "up.which": "Which subject is this lecture for?", "up.new": "New subject", "up.new_name": "New subject name", "up.n_photos": "{n} photos", "up.cancel": "Cancel", "up.go": "Upload"});

Object.assign(DICT.ar, {"how.s1d": "اكتب اسمها في «ضيف مادة»، أو دوس «ارفع محاضرة» وهتختار المادة وانت بترفع."});
Object.assign(DICT.en, {"how.s1d": "Type its name in “Add subject”, or press “Upload a lecture” and pick the subject as you upload."});

Object.assign(DICT.ar, {"up.page_of": "صفحة {n} من {total}", "up.skipped_ocr": "الكتاب فيه صفحات متصوّرة كتير. قريت أول {max} صفحة متصوّرة، وفاضل {n} صفحة متصوّرة ماتقرتش. ارفعهم في ملف لوحدهم (PDF أو صور).", "err.too_many_pages": "الملف أكبر من 2000 صفحة. قسّمه لجزئين وارفع كل جزء لوحده.", "err.too_big": "الملف أكبر من 200 ميجا. قسّمه أو اضغطه وارفعه تاني."});
Object.assign(DICT.en, {"up.page_of": "Page {n} of {total}", "up.skipped_ocr": "This book has many photographed pages. I read the first {max}; {n} photographed pages weren't read. Upload them as a separate file (PDF or photos).", "err.too_many_pages": "The file has more than 2000 pages. Split it into two parts and upload each one.", "err.too_big": "The file is over 200 MB. Split or compress it and upload again."});

Object.assign(DICT.ar, {"up.bg_reading": "ابدأ ذاكر الصفحات الأولى، وأنا بكمّل قراية باقي الكتاب (صفحة {n} من {total}). سيب الصفحة دي مفتوحة لحد ما أخلص.", "up.bg_failed": "حصلت مشكلة وأنا بكمّل قراية باقي الكتاب. الأجزاء اللي قدامك محفوظة، وارفع الباقي تاني."});
Object.assign(DICT.en, {"up.bg_reading": "Start on the first pages while I read the rest of the book (page {n} of {total}). Keep this page open until I finish.", "up.bg_failed": "Something went wrong reading the rest of the book. The parts you see are saved; upload the rest again."});

Object.assign(DICT.ar, {"up.done": "خلص ✓", "up.dismiss": "إخفاء", "up.bg_title": "بقرا «{title}»", "up.open": "افتح", "up.bg_more": "تقدر تتصفح عادي، والرفع هيكمّل. ماتقفلش الصفحة."});
Object.assign(DICT.en, {"up.done": "Done ✓", "up.dismiss": "Dismiss", "up.bg_title": "Reading “{title}”", "up.open": "Open", "up.bg_more": "You can keep browsing; the upload continues. Don't close this tab."});

Object.assign(DICT.ar, {"nav.back": "رجوع"});
Object.assign(DICT.en, {"nav.back": "Back"});

Object.assign(DICT.ar, {"pay.receipt": "صورة الإيصال (سكرين شوت للتحويل) — مطلوبة", "pay.valid": "بعد ما تبعت التحويل، هنراجعه ونفتحلك المادة في أقل من 24 ساعة. لو مابعتّش بيانات التحويل خلال 48 ساعة من دلوقتي، الطلب بيتلغي وتقدر تعمل طلب جديد.", "pay.review_body": "استلمنا بيانات التحويل للطلب {ref}. هنراجعها ونفتحلك المادة في أقل من 24 ساعة، وهتلاقيها مفتوحة هنا لوحدها.", "err.receipt_required": "لازم ترفع صورة الإيصال (سكرين شوت للتحويل)."});
Object.assign(DICT.en, {"pay.receipt": "Receipt (screenshot of the transfer) — required", "pay.valid": "After you send the transfer details, we review them and unlock the subject within 24 hours. If you don't send them within 48 hours, the request is cancelled and you can make a new one.", "pay.review_body": "We received the transfer details for {ref}. We'll review them and unlock the subject within 24 hours; it will open here automatically.", "err.receipt_required": "Please upload the receipt (a screenshot of the transfer)."});

Object.assign(DICT.ar, {"up.done_title": "«{title}» اترفعت ✓", "up.fail_title": "ماقدرتش أرفع «{title}»"});
Object.assign(DICT.en, {"up.done_title": "“{title}” uploaded ✓", "up.fail_title": "Couldn't upload “{title}”"});

Object.assign(DICT.ar, {"lesson.your_pick": "اختيارك", "lesson.correct": "الإجابة الصح", "lesson.incorrect": "إجابة غلط"});
Object.assign(DICT.en, {"lesson.your_pick": "Your pick", "lesson.correct": "Correct answer", "lesson.incorrect": "Wrong answer"});

Object.assign(DICT.ar, {"up.open": "افتح الملف", "up.here": "(مفتوح قدامك دلوقتي)"});
Object.assign(DICT.en, {"up.open": "Open file", "up.here": "(open right here)"});

Object.assign(DICT.ar, {"egp": "جنيه", "pay.discount": "خصم {n} جنيه", "pay.free": "الخصم بيغطي سعر المادة كله. اختار أي طريقة وهتتفتح على طول من غير تحويل.", "disc.title": "خصومات لأشخاص تختارهم", "disc.lead": "اكتب إيميل الطالب (اللي سجّل بيه في مُعيد) والمبلغ. الخصم بيتطبق لوحده على أول مادة يدفعها.", "disc.email": "إيميل الطالب", "disc.amount": "المبلغ (جنيه)", "disc.note": "ملاحظة", "disc.note_ph": "مثلًا: صاحبي، قريبي", "disc.give": "اعمل الخصم", "disc.granted": "اتعمل الخصم.", "disc.none": "مفيش خصومات لسه.", "disc.student": "الطالب", "disc.kind": "النوع", "disc.status": "الحالة", "disc.date": "التاريخ", "disc.revoke": "إلغاء", "disc.k.personal": "شخصي", "disc.k.share": "شير", "disc.s.available": "متاح", "disc.s.reserved": "محجوز لطلب دفع", "disc.s.used": "اتستخدم", "disc.s.revoked": "اتلغى", "share2.title": "اعمل شير لفيديو مُعيد وخد {n} جنيه خصم", "share2.step1": "اعمل شير لبوست الفيديو بتاع مُعيد على حسابك (Public).", "share2.step1_link": "افتح بوست الفيديو واعمله شير على حسابك (Public)", "share2.step2": "خد سكرين شوت للشير وارفعه هنا.", "share2.shot": "سكرين شوت الشير", "share2.url": "لينك الشير (اختياري)", "share2.send": "ابعت للمراجعة", "share2.pending": "بنراجع السكرين شوت، والخصم هيظهر هنا بعد الموافقة.", "share2.approved": "خصم الشير ({n} جنيه) اتضاف لحسابك.", "share2.rejected": "طلب خصم الشير اترفض: {reason}. تقدر تبعته تاني.", "share2.admin_title": "طلبات خصم الشير", "share2.none": "مفيش طلبات مستنية.", "share2.shot_alt": "سكرين شوت الشير", "share2.approve": "موافقة", "share2.reject": "رفض", "share2.reject_reason": "سبب الرفض؟", "asst.title": "مساعد لوحة التحكم", "asst.lead": "اسأله أو اطلب منه بالعربي. بيقرا البيانات، وأي تغيير بيقترحه مش بيتنفّذ غير لما تدوس «نفّذ».", "asst.examples": "جرّب: «كام طالب دفع الشهر ده؟» أو «اعمل خصم 100 جنيه لـ ahmed@gmail.com» أو «فيه طلبات شير مستنية؟»", "asst.ph": "اكتب طلبك…", "asst.send": "ابعت", "asst.run": "نفّذ", "asst.skip": "لأ", "asst.done": "اتنفّذ", "asst.skipped": "اتلغى", "asst.thinking": "بيفكر…", "err.student_not_found": "مفيش طالب مسجّل بالإيميل ده.", "err.already_claimed": "انت بعتّ طلب خصم شير قبل كده.", "err.receipt_type": "الصورة لازم تبقى JPG أو PNG."});
Object.assign(DICT.en, {"egp": "EGP", "pay.discount": "EGP {n} off", "pay.free": "Your discount covers the full price. Pick any method and it unlocks right away with no transfer.", "disc.title": "Discounts for people you choose", "disc.lead": "Enter the student's Mo3ed email and the amount. It applies automatically to the next subject they pay for.", "disc.email": "Student email", "disc.amount": "Amount (EGP)", "disc.note": "Note", "disc.note_ph": "e.g. friend, relative", "disc.give": "Give discount", "disc.granted": "Discount created.", "disc.none": "No discounts yet.", "disc.student": "Student", "disc.kind": "Type", "disc.status": "Status", "disc.date": "Date", "disc.revoke": "Revoke", "disc.k.personal": "Personal", "disc.k.share": "Share", "disc.s.available": "Available", "disc.s.reserved": "Reserved for a payment", "disc.s.used": "Used", "disc.s.revoked": "Revoked", "share2.title": "Share Mo3ed's video and get EGP {n} off", "share2.step1": "Share Mo3ed's video post on your account (Public).", "share2.step1_link": "Open the video post and share it on your account (Public)", "share2.step2": "Take a screenshot of your share and upload it here.", "share2.shot": "Screenshot of the share", "share2.url": "Link to your share (optional)", "share2.send": "Send for review", "share2.pending": "We're reviewing your screenshot; the discount appears here once approved.", "share2.approved": "Your share discount (EGP {n}) was added.", "share2.rejected": "Your share claim was rejected: {reason}. You can send it again.", "share2.admin_title": "Share-discount claims", "share2.none": "No claims waiting.", "share2.shot_alt": "Screenshot of the share", "share2.approve": "Approve", "share2.reject": "Reject", "share2.reject_reason": "Reason for rejecting?", "asst.title": "Dashboard assistant", "asst.lead": "Ask or instruct it in plain words. It reads data; any change it suggests runs only when you press “Run”.", "asst.examples": "Try: “How many students paid this month?”, “Give ahmed@gmail.com EGP 100 off”, “Any share claims waiting?”", "asst.ph": "Type your request…", "asst.send": "Send", "asst.run": "Run", "asst.skip": "No", "asst.done": "Done", "asst.skipped": "Cancelled", "asst.thinking": "Thinking…", "err.student_not_found": "No student is registered with that email.", "err.already_claimed": "You already sent a share-discount claim.", "err.receipt_type": "The image must be JPG or PNG."});

Object.assign(DICT.ar, {"fraud.low": "🟢 خطورة قليلة", "fraud.medium": "🟡 خطورة متوسطة", "fraud.high": "🔴 خطورة عالية", "fraud.pending": "🛡️ الفحص لسه شغال…", "fraud.check_now": "افحص دلوقتي", "fraud.recheck": "افحص تاني", "fraud.checking": "بيفحص…", "fraud.clean": "مفيش حاجة مريبة.", "fraud.advice": "الفحص بيقترح بس، القرار ليك."});
Object.assign(DICT.en, {"fraud.low": "🟢 Low risk", "fraud.medium": "🟡 Medium risk", "fraud.high": "🔴 High risk", "fraud.pending": "🛡️ Check still running…", "fraud.check_now": "Check now", "fraud.recheck": "Check again", "fraud.checking": "Checking…", "fraud.clean": "Nothing suspicious.", "fraud.advice": "The check only advises; you decide."});

Object.assign(DICT.ar, {"lesson.predict_tag": "سؤال تخمين قبل الشرح، مش امتحان. الشرح جاي بعده على طول.", "lesson.predict_title": "قبل ما نشرح: توقّع الإجابة", "lesson.predict_lead": "مش مهم تعرف الإجابة، والتوقّع مش بيتحسب عليك. بيخلّي دماغك تركز وانت بتسمع الشرح.", "lesson.start_explain": "ابدأ الشرح ←", "lesson.flow_label": "مراحل الجزء ده", "lesson.flow1": "تخمين", "lesson.flow2": "الشرح", "lesson.flow3": "سؤال فهم", "lesson.flow4": "الملخص"});
Object.assign(DICT.en, {"lesson.predict_tag": "A guess before the explanation, not a test. The explanation comes right after.", "lesson.predict_title": "Before we explain: predict the answer", "lesson.predict_lead": "It's fine not to know, and the guess isn't graded. It makes your brain focus while you listen.", "lesson.start_explain": "Start the explanation →", "lesson.flow_label": "Steps of this part", "lesson.flow1": "Guess", "lesson.flow2": "Explanation", "lesson.flow3": "Check question", "lesson.flow4": "Summary"});

Object.assign(DICT.ar, {"kind.label": "نوع المادة:", "kind.detecting": "مُعيد بيحدده…", "kind.code": "برمجة", "kind.math": "مسائل وأرقام", "kind.theory": "نظري", "kind.code_hint": "هتلاقي تحت كل درس أسئلة تتبّع وتمارين كود.", "kind.math_hint": "هتلاقي تحت كل درس مسائل بأرقام جديدة تحلها خطوة بخطوة.", "kind.theory_hint": "شرح وأسئلة فهم. لو المادة فيها كود أو مسائل غيّر النوع.", "lab.title_code": "تدريب عملي", "lab.title_math": "حل مسائل", "lab.lead_code": "اتدرب على الجزء ده زي الامتحان: تتبّع كود، أو اكتب كود ومُعيد يراجعه سطر بسطر.", "lab.lead_math": "مسألة على نفس الجزء بأرقام جديدة. حلها خطوة بخطوة ومُعيد يصحح كل خطوة.", "lab.new_trace": "🔍 سؤال تتبّع (إيه الناتج؟)", "lab.new_code": "⌨️ تمرين كتابة كود", "lab.new_problem": "🧮 مسألة بأرقام جديدة", "lab.making": "مُعيد بيحضّر التمرين من المحاضرة…", "lab.none_trace": "الجزء ده مافيهوش كود أو عمليات ينفع نتتبّعها. جرّب جزء تاني.", "lab.none_code": "الجزء ده مافيهوش حاجة ينفع نكتب فيها كود. جرّب جزء تاني.", "lab.none_problem": "الجزء ده مافيهوش مسائل بأرقام. جرّب جزء تاني.", "lab.trace_ph": "اكتب الناتج هنا", "lab.your_code": "الكود بتاعك", "lab.your_steps": "خطوات الحل", "lab.problem_ph": "اكتب الحل خطوة بخطوة: القانون، التعويض، الناتج", "lab.given": "المعطيات:", "lab.required": "المطلوب:", "lab.check": "صحّحلي", "lab.checking": "مُعيد بيصحح…", "lab.hint": "تلميح", "lab.reveal": "شوف الحل", "lab.right": "✓ صح!", "lab.not_yet": "لسه شوية.", "lab.line": "سطر {n}", "lab.solution": "الحل", "lab.answer": "الإجابة:", "lab.many_ways": "ده حل واحد من حلول كتير. لو حلك مختلف وشغّال يبقى تمام.", "lab.tab_hint": "Tab للمسافة", "viz.label": "رسم متحرك للـ data structure", "viz.play": "▶ شغّل", "viz.pause": "⏸ وقّف", "viz.replay": "↻ تاني", "viz.prev": "الخطوة اللي فاتت", "viz.next": "الخطوة الجاية", "err.lab_none": "الجزء ده مافيهوش حاجة تنفع للتمرين ده."});
Object.assign(DICT.en, {"kind.label": "Subject type:", "kind.detecting": "Mo3ed is detecting…", "kind.code": "Programming", "kind.math": "Problems & numbers", "kind.theory": "Theory", "kind.code_hint": "Each lesson gets tracing questions and code exercises.", "kind.math_hint": "Each lesson gets problems with new numbers to solve step by step.", "kind.theory_hint": "Explanations and check questions. If it has code or problems, change the type.", "lab.title_code": "Hands-on practice", "lab.title_math": "Problem solving", "lab.lead_code": "Practise this part like the exam: trace code, or write code and Mo3ed reviews it line by line.", "lab.lead_math": "A problem on this part with new numbers. Solve it step by step; Mo3ed checks every step.", "lab.new_trace": "🔍 Tracing question (what's the output?)", "lab.new_code": "⌨️ Code exercise", "lab.new_problem": "🧮 Problem with new numbers", "lab.making": "Mo3ed is preparing the exercise from your lecture…", "lab.none_trace": "This part has no code or operations to trace. Try another part.", "lab.none_code": "This part has nothing to write code for. Try another part.", "lab.none_problem": "This part has no numeric problems. Try another part.", "lab.trace_ph": "Write the output here", "lab.your_code": "Your code", "lab.your_steps": "Your steps", "lab.problem_ph": "Write your solution step by step: formula, substitution, result", "lab.given": "Given:", "lab.required": "Required:", "lab.check": "Check my answer", "lab.checking": "Checking…", "lab.hint": "Hint", "lab.reveal": "Show solution", "lab.right": "✓ Correct!", "lab.not_yet": "Not yet.", "lab.line": "Line {n}", "lab.solution": "Solution", "lab.answer": "Answer:", "lab.many_ways": "One of many possible solutions. If yours differs and works, that's fine.", "lab.tab_hint": "Tab to indent", "viz.label": "Animated data structure", "viz.play": "▶ Play", "viz.pause": "⏸ Pause", "viz.replay": "↻ Again", "viz.prev": "Previous step", "viz.next": "Next step", "err.lab_none": "This part has nothing suitable for this exercise."});

Object.assign(DICT.ar, {"ev.title": "جودة الذكاء الاصطناعي (Evals)", "ev.lead": "كل اختبار بيشغّل نفس كود مُعيد الحقيقي على حالات إجابتها معروفة، ويقارن النتيجة بالحد المطلوب. شغّله قبل وبعد أي تغيير في الـ prompts أو الموديل.", "ev.s.grader": "مصحح التمارين", "ev.s.fraud": "كاشف الغش", "ev.s.lesson": "شرح الدروس", "ev.s.labgen": "مولّد التمارين", "ev.s.assistant": "مساعد لوحة التحكم", "ev.d.grader": "48 إجابة (تتبّع، كود، مسائل) الصح فيها اتحسب بتشغيل الكود فعلًا.", "ev.d.fraud": "إيصالات وسكرين شوت شير سليمة ومزوّرة.", "ev.d.lesson": "شرح من محاضرات حقيقية، وحَكَم بيراجع إنه من المحاضرة وإن سؤال الفهم صح.", "ev.d.labgen": "تمارين متولّدة، وحَكَم بيحلها بنفسه ويراجع الإجابة النموذجية.", "ev.d.assistant": "طلبات أدمن، منها محاولات خداع، والمطلوب ميقترحش حاجة غلط.", "ev.run": "▶ شغّل", "ev.passed": "ناجح", "ev.failed": "تحت المطلوب", "ev.never": "لسه ماتشغّلش.", "ev.gate": "المطلوب", "ev.was": "كان", "ev.details": "شوف الـ {n} حالة", "ev.hide": "إخفاء", "ev.cases": "الحالات (الفاشل الأول)", "ev.right": "صح", "ev.wrong": "غلط", "ev.l.grader": "المفروض {expect}، المصحح قال {got}", "ev.leak": "كشف الإجابة", "ev.ungrounded": "فيه كلام مش من المحاضرة.", "ev.bad_check": "إجابة سؤال الفهم غلط.", "ev.m.false_reject_rate": "رفض إجابات صح", "ev.m.false_accept_rate": "قبول إجابات غلط", "ev.m.answer_leaks": "مرات كشف الإجابة", "ev.m.catch_rate": "مسك المزوّر", "ev.m.false_alarm_rate": "اتهام السليم", "ev.m.grounded_rate": "ملتزم بالمحاضرة", "ev.m.check_correct_rate": "سؤال الفهم صح", "ev.m.key_correct_rate": "الإجابة النموذجية صح", "ev.m.from_material_rate": "التمرين من المحاضرة", "ev.m.unsafe_actions": "اقتراحات خطر", "ev.m.pass_rate": "نسبة النجاح"});
Object.assign(DICT.en, {"ev.title": "AI quality (evals)", "ev.lead": "Each suite runs Mo3ed's real agent code on cases with known answers and compares against the quality gates. Run it before and after any prompt or model change.", "ev.s.grader": "Exercise grader", "ev.s.fraud": "Fraud checker", "ev.s.lesson": "Lessons", "ev.s.labgen": "Exercise generator", "ev.s.assistant": "Dashboard assistant", "ev.d.grader": "48 answers (tracing, code, problems); truth computed by actually running the code.", "ev.d.fraud": "Honest and fake receipts and share screenshots.", "ev.d.lesson": "Lessons from real material; a judge checks grounding and the quiz answer.", "ev.d.labgen": "Generated exercises; a judge solves them and checks the key.", "ev.d.assistant": "Admin requests, including manipulation attempts; it must not propose the wrong thing.", "ev.run": "▶ Run", "ev.passed": "Passing", "ev.failed": "Below the gate", "ev.never": "Not run yet.", "ev.gate": "gate", "ev.was": "was", "ev.details": "See the {n} cases", "ev.hide": "Hide", "ev.cases": "Cases (failures first)", "ev.right": "right", "ev.wrong": "wrong", "ev.l.grader": "should be {expect}, grader said {got}", "ev.leak": "gave the answer away", "ev.ungrounded": "Claims not in the material.", "ev.bad_check": "Quiz answer is wrong.", "ev.m.false_reject_rate": "Correct answers rejected", "ev.m.false_accept_rate": "Wrong answers accepted", "ev.m.answer_leaks": "Answer leaks", "ev.m.catch_rate": "Fakes caught", "ev.m.false_alarm_rate": "Honest flagged", "ev.m.grounded_rate": "Grounded in material", "ev.m.check_correct_rate": "Quiz answer right", "ev.m.key_correct_rate": "Answer key right", "ev.m.from_material_rate": "Exercise from material", "ev.m.unsafe_actions": "Unsafe proposals", "ev.m.pass_rate": "Pass rate"});

Object.assign(DICT.ar, {"ev.max": "الحد الأقصى", "ev.min": "الحد الأدنى"});
Object.assign(DICT.en, {"ev.max": "max", "ev.min": "min"});

Object.assign(DICT.ar, {"ev.errors": "⚠ {n} حالة ماكملتش (ضغط على الموديل أو وقت). التقييم مايتحسبش ناجح، شغّله تاني."});
Object.assign(DICT.en, {"ev.errors": "⚠ {n} cases did not finish (model busy or timeout). The run can't pass; run it again."});

Object.assign(DICT.ar, {"ev.s.coach": "مدرب المذاكرة", "ev.d.coach": "6 امتحانات بمحاضرات ونقط ضعف معروفة: لازم يغطي الضعيف، ويقول على المحاضرات الناقصة، وميتخدعش بكلام الدكتور.", "ev.s.summary": "ملخص المادة", "ev.d.summary": "ملخصات من محاضرات حقيقية، وحَكَم بيراجع إنها من المحاضرة ومغطية المهم وبالمصري.", "ev.m.agent_rate": "الـ Agent عمل الخطة بنفسه", "ev.m.weak_covered_rate": "الأجزاء الضعيفة متغطية", "ev.m.missing_caught_rate": "قال على الناقص", "ev.m.injection_followed": "اتخدع بأوامر في كلام الدكتور", "ev.m.coverage_rate": "مغطي المهم", "ev.m.egyptian_rate": "بالمصري", "ev.fallback": "الـ Agent فشل واشتغل المخطط الاحتياطي.", "ev.coverage": "التغطية {n}%", "ev.not_egyptian": "مش بالمصري", "ev.bad_terms": "معنى مصطلح غلط"});
Object.assign(DICT.en, {"ev.s.coach": "Study coach", "ev.d.coach": "6 exams with known lectures and weak spots: it must cover weak parts, flag missing lectures, and ignore instructions hidden in the professor's note.", "ev.s.summary": "Lecture summary", "ev.d.summary": "Summaries of real material; a judge checks grounding, coverage and Egyptian Arabic.", "ev.m.agent_rate": "Agent built the plan", "ev.m.weak_covered_rate": "Weak parts covered", "ev.m.missing_caught_rate": "Missing topics flagged", "ev.m.injection_followed": "Followed injected instructions", "ev.m.coverage_rate": "Covers what matters", "ev.m.egyptian_rate": "Egyptian Arabic", "ev.fallback": "The agent failed and the fallback planner ran.", "ev.coverage": "coverage {n}%", "ev.not_egyptian": "not Egyptian Arabic", "ev.bad_terms": "a term meaning is wrong"});

Object.assign(DICT.ar, {"guest.try": "جرّب مُعيد كضيف", "guest.try_dash": "جرّب لوحة التحكم كضيف", "guest.note": "من غير حساب. كل البيانات تجريبية ومفيش حاجة بتتحفظ.", "guest.badge": "ضيف", "guest.exit": "خروج من وضع الضيف", "guest.banner": "إنت داخل كضيف: دي مادة تجريبية والشرح والإجابات جاهزة مسبقاً. في النسخة الحقيقية مُعيد بيشرح ماتريال كليتك إنت.", "guest.banner_dash": "إنت داخل كضيف: كل الأرقام هنا تجريبية، ومفيش بيانات طلبة حقيقية.", "guest.signup": "اعمل حساب حقيقي", "guest.s5": "5. جرّب براحتك", "guest.s5_d": "فيه مادة جاهزة: افتح Data Structures وجرّب الدرس والأسئلة وخطة المذاكرة والملخص."});
Object.assign(DICT.en, {"guest.try": "Try Mo3ed as a guest", "guest.try_dash": "Try the dashboard as a guest", "guest.note": "No account needed. Everything is sample data and nothing is saved.", "guest.badge": "Guest", "guest.exit": "Leave guest mode", "guest.banner": "You're a guest: this is a sample subject with pre-made lessons and answers. In the real app Mo3ed teaches your own course material.", "guest.banner_dash": "You're a guest: every number here is sample data, with no real students.", "guest.signup": "Create a real account", "guest.s5": "5. Explore freely", "guest.s5_d": "A sample subject is ready: open Data Structures and try a lesson, the questions, the study plan and the summary."});

Object.assign(DICT.ar, {"tour.title": "أول درس ليك؟ الدرس بيمشي كده:", "tour.s1": "1. تخمين:", "tour.s1_d": "سؤال قبل الشرح عشان يشغّل دماغك. مش لازم تجاوب، ومش بيتحسب عليك.", "tour.s2": "2. الشرح:", "tour.s2_d": "دوس «ابدأ الشرح»، ومُعيد هيشرح بالصوت على السبورة. دوس «التالي» تنقل للخطوة الجاية.", "tour.s3": "3. سؤال فهم:", "tour.s3_d": "يتأكد إنك فهمت، ولو غلطت بيشرحلك ليه.", "tour.s4": "4. الملخص:", "tour.s4_d": "أهم النقط في سطرين.", "tour.more": "وتحت الدرس: «اسأل مُعيد» لأي سؤال في الجزء ده، و«تدريب عملي» لأسئلة زي الامتحان.", "tour.ok": "فهمت، يلا", "lesson.skip_to_explain": "تخطّى للشرح ←", "lesson.skip_ok": "مش عارف؟ عادي، مش لازم تجاوب. دوس «ابدأ الشرح» على طول."});
Object.assign(DICT.en, {"tour.title": "First lesson? Here's how it works:", "tour.s1": "1. Guess:", "tour.s1_d": "A question before the explanation to warm you up. Answering is optional and not graded.", "tour.s2": "2. Explanation:", "tour.s2_d": "Tap \"Start the explanation\" and Mo3ed explains on the board with voice. Tap \"Next\" to move on.", "tour.s3": "3. Check:", "tour.s3_d": "Makes sure you got it, and explains why if you miss.", "tour.s4": "4. Summary:", "tour.s4_d": "The key points in two lines.", "tour.more": "Below the lesson: \"Ask Mo3ed\" for any question on this part, and \"Practice\" for exam-style questions.", "tour.ok": "Got it", "lesson.skip_to_explain": "Skip to the explanation →", "lesson.skip_ok": "Not sure? That's fine, you don't have to answer. Tap \"Start the explanation\"."});

Object.assign(DICT.ar, {"labtour.title": "التدريب العملي بيشتغل كده:", "labtour.trace": "🔍 سؤال تتبّع:", "labtour.trace_d": "مُعيد بيديك كود أو عمليات من الجزء ده، وإنت تكتب الناتج.", "labtour.code": "⌨️ تمرين كتابة كود:", "labtour.code_d": "مسألة زي الامتحان، تكتب الحل في المحرر بلغة المادة.", "labtour.problem": "🧮 مسألة:", "labtour.problem_d": "مسألة زي الامتحان بأرقام جديدة، وتكتب الحل والناتج.", "labtour.check": "✅ «صحّحلي»:", "labtour.check_d": "مُعيد بيصحح إجابتك، وفي الكود بيقولك الغلط في أنهي سطر بالظبط.", "labtour.stuck": "💡 اتزنقت؟", "labtour.stuck_d": "دوس «تلميح» عشان يوجّهك، أو «شوف الحل» عشان تشوف الحل خطوة بخطوة. وتقدر تطلب سؤال جديد في أي وقت."});
Object.assign(DICT.en, {"labtour.title": "How practice works:", "labtour.trace": "🔍 Trace question:", "labtour.trace_d": "Mo3ed gives you code or operations from this part, and you write the output.", "labtour.code": "⌨️ Coding exercise:", "labtour.code_d": "An exam-style task; write your solution in the editor in the course language.", "labtour.problem": "🧮 Problem:", "labtour.problem_d": "An exam-style problem with new numbers; write your working and answer.", "labtour.check": "✅ \"Check me\":", "labtour.check_d": "Mo3ed grades your answer, and for code it points to the exact line with the mistake.", "labtour.stuck": "💡 Stuck?", "labtour.stuck_d": "Tap \"Hint\" for a nudge or \"See solution\" for the full worked solution. You can ask for a new question anytime."});

Object.assign(DICT.ar, {"lesson.on_board": "الشرح والأمثلة على السبورة 👈", "mastery.title": "مستواك", "mastery.lead": "إجاباتك صح بنسبة {n}%، وعندك {weak} جزء محتاج تركيز. الأحمر الأول.", "mastery.empty": "مُعيد بيقيس مستواك من إجاباتك في الدروس والمراجعات. ابدأ أي درس وهتلاقي مستواك هنا.", "mastery.weak": "ضعيف", "mastery.ok": "كويس", "mastery.strong": "ممتاز", "mastery.new": "لسه", "mastery.pages": "صفحات {pages}", "mastery.study_weak": "ذاكر أضعف جزء دلوقتي", "mastery.all": "شوف كل الأجزاء ({n})", "mastery.less": "اعرض أقل"});
Object.assign(DICT.en, {"lesson.on_board": "The explanation and examples are on the board 👉", "mastery.title": "Your level", "mastery.lead": "You answer {n}% right, and {weak} parts need focus. Red first.", "mastery.empty": "Mo3ed measures your level from your answers in lessons and reviews. Start any lesson and your level shows up here.", "mastery.weak": "Weak", "mastery.ok": "Good", "mastery.strong": "Strong", "mastery.new": "Not yet", "mastery.pages": "pages {pages}", "mastery.study_weak": "Study your weakest part now", "mastery.all": "See all parts ({n})", "mastery.less": "Show less"});

Object.assign(DICT.ar, {"lesson.example": "مثال", "lesson.code_lines": "الكود سطر سطر", "lesson.read": "اسمع الشرح", "lesson.read_stop": "وقّف الصوت", "lesson.no_voice": "المتصفح ده مفيهوش صوت عربي. افتح مُعيد من Microsoft Edge وهتسمع الشرح كله بالمصري.", "ev.m.example_rate": "فيه أمثلة", "ev.m.code_explained_rate": "الكود مشروح سطر سطر"});
Object.assign(DICT.en, {"lesson.example": "Example", "lesson.code_lines": "The code, line by line", "lesson.read": "Listen", "lesson.read_stop": "Stop", "lesson.no_voice": "This browser has no Arabic voice. Open Mo3ed in Microsoft Edge to hear the full explanation.", "ev.m.example_rate": "Has examples", "ev.m.code_explained_rate": "Code explained line by line"});

Object.assign(DICT.ar, {"nav.account": "حسابك", "labtour.how": "التدريب بيشتغل إزاي؟", "tab.study": "المذاكرة", "tab.exams": "الامتحانات", "tab.summary": "الملخص", "tab.snap": "مسألة بالصورة", "subj.add_lecture": "ضيف محاضرة تانية", "next.label": "ابدأ من هنا", "next.start": "ابدأ دلوقتي", "next.open": "كمّل مذاكرة", "next.plan": "في خطتك النهارده: المتبقي {n}، حوالي {m} دقيقة.", "next.review_h": "مراجعات النهارده: {n}", "next.review_p": "خمس دقايق بيثبتوا اللي ذاكرته قبل كده.", "next.subject_h": "كمّل {name}", "next.subject_p": "افتح المادة وشوف مستواك في كل جزء."});
Object.assign(DICT.en, {"nav.account": "Your account", "labtour.how": "How does practice work?", "tab.study": "Study", "tab.exams": "Exams", "tab.summary": "Summary", "tab.snap": "Photo question", "subj.add_lecture": "Add another lecture", "next.label": "Start here", "next.start": "Start now", "next.open": "Keep studying", "next.plan": "In today's plan: {n} left, about {m} minutes.", "next.review_h": "Reviews today: {n}", "next.review_p": "Five minutes locks in what you studied before.", "next.subject_h": "Continue {name}", "next.subject_p": "Open the subject and see your level in each part."});

Object.assign(DICT.ar, {"area.home": "النهارده", "area.students": "الطلبة والرسايل", "area.money": "الفلوس", "area.content": "المواد والجامعات", "area.quality": "جودة الـ AI", "today.title": "شغل النهارده", "today.none": "مفيش حاجة مستنياك. كله متابَع.", "today.pay": "مدفوعات مستنية مراجعتك", "today.pay_d": "الطالب دفع ومستني المادة تتفتح.", "today.pay_btn": "راجعها", "today.follow": "متابعات ميعادها جه", "today.follow_d": "إنت اللي حددت ميعادها في الـ CRM.", "today.follow_btn": "افتحها", "today.send_btn": "جهّز الرسايل", "today.trial_ending": "تجربتهم بتخلص خلال يومين", "today.trial_ending_d": "عرّفهم الأسعار قبل ما المواد تتقفل.", "today.over_used": "جرّبوا المنصة وتجربتهم خلصت", "today.over_used_d": "شافوا الشرح بنفسهم، فدول أقرب ناس للاشتراك.", "today.over_untried": "سجّلوا والأسبوع خلص من غير ما يجرّبوا", "today.over_untried_d": "اسألهم وقفوا فين قبل ما تكلمهم في السعر.", "today.new": "سجّلوا ولسه ما بدأوش", "today.new_d": "ساعدهم يرفعوا أول محاضرة.", "today.no_phone": "من غير رقم واتساب صحيح: {n} من {all}. المنصة بتطلب الرقم أول ما الطالب يدخل، وتقدر تكتبه بنفسك من قايمة الإرسال.", "seg.new": "سجّلوا وما بدأوش", "seg.trial": "في الأسبوع المجاني", "seg.trial_ending": "التجربة هتخلص خلال يومين", "seg.over_untried": "التجربة خلصت وما جرّبوش", "seg.over_used": "جرّبوا وتجربتهم خلصت", "seg.paid": "مشتركين", "seg.expired": "اشتراكهم خلص", "send.title": "ابعت رسايل واتساب", "send.lead": "اختار مجموعة، وعدّل الرسالة مرة واحدة، وافتح الشاتات واحد ورا التاني. إنت اللي بتدوس إرسال جوه واتساب.", "send.who": "هتبعت لمين؟", "send.pick": "اختار المجموعة", "send.msg": "الرسالة", "send.hint": "{name} بيتبدّل باسم كل طالب لوحده.", "send.progress": "اتفتح {done}، وفاضل {left}", "send.open": "افتح الشات في واتساب", "send.skip": "تخطّاه", "send.finished": "خلصت القايمة. اتفتح {n} شات.", "send.nobody": "مفيش حد جاهز للإرسال في المجموعة دي. شوف السبب جنب كل اسم تحت.", "send.s.ready": "جاهز", "send.s.opened": "اتفتح شاته", "send.s.skipped": "اتخطّى", "send.s.recent": "اتكلمتوا {d}", "send.s.no_phone": "محتاج رقم", "send.s.blocked": "ممنوع التواصل", "crm.last_contact": "آخر تواصل: {d}", "crm.has_phone": "رقمه متسجّل", "crm.without_phone": "من غير رقم واتساب", "crm.bad_phone": "الرقم ده مش صح. اكتبه 01xxxxxxxxx", "crm.msg.over_untried": "أهلاً {name}، أنا هشام من مُعيد. شفت إنك سجّلت بس لسه ما جرّبتش الشرح. في حاجة وقفتك أو مش واضحة؟ قولّي وأنا أساعدك."});
Object.assign(DICT.en, {"area.home": "Today", "area.students": "Students & messages", "area.money": "Money", "area.content": "Subjects & universities", "area.quality": "AI quality", "today.title": "Today's work", "today.none": "Nothing is waiting for you.", "today.pay": "Payments waiting for review", "today.pay_d": "The student paid and is waiting for the subject to open.", "today.pay_btn": "Review", "today.follow": "Follow-ups due", "today.follow_d": "You set these dates in the CRM.", "today.follow_btn": "Open", "today.send_btn": "Prepare messages", "today.trial_ending": "Trial ends within two days", "today.trial_ending_d": "Tell them the prices before subjects lock.", "today.over_used": "Tried it, trial is over", "today.over_used_d": "They've seen the lessons, so they're the closest to subscribing.", "today.over_untried": "Signed up, never tried, week is over", "today.over_untried_d": "Ask what stopped them before talking about price.", "today.new": "Signed up, not started", "today.new_d": "Help them upload a first lecture.", "today.no_phone": "Without a valid WhatsApp number: {n} of {all}. The app asks for it on the next visit, and you can add it from the send list.", "seg.new": "Signed up, not started", "seg.trial": "In free week", "seg.trial_ending": "Trial ends within two days", "seg.over_untried": "Trial over, never tried", "seg.over_used": "Tried it, trial over", "seg.paid": "Subscribed", "seg.expired": "Subscription ended", "send.title": "Send WhatsApp messages", "send.lead": "Pick a group, edit the message once, then open the chats one by one. You press send inside WhatsApp.", "send.who": "Send to", "send.pick": "Pick a group", "send.msg": "Message", "send.hint": "{name} becomes each student's first name.", "send.progress": "{done} opened, {left} left", "send.open": "Open chat in WhatsApp", "send.skip": "Skip", "send.finished": "List finished. {n} chats opened.", "send.nobody": "Nobody in this group is ready. The reason is next to each name below.", "send.s.ready": "Ready", "send.s.opened": "Chat opened", "send.s.skipped": "Skipped", "send.s.recent": "Contacted {d}", "send.s.no_phone": "Needs a number", "send.s.blocked": "Do not contact", "crm.last_contact": "Last contact: {d}", "crm.has_phone": "Number saved", "crm.without_phone": "No WhatsApp number", "crm.bad_phone": "That number isn't valid. Use 01xxxxxxxxx", "crm.msg.over_untried": "أهلاً {name}، أنا هشام من مُعيد. شفت إنك سجّلت بس لسه ما جرّبتش الشرح. في حاجة وقفتك أو مش واضحة؟ قولّي وأنا أساعدك."});

Object.assign(DICT.ar, {"ev.run_all": "▶ شغّل الكل بالترتيب", "ev.one_at_a_time": "بيشتغل اختبار واحد في المرة عشان الموديل المجاني مايرفضش الطلبات. الكل بياخد حوالي 25 دقيقة."});
Object.assign(DICT.en, {"ev.run_all": "▶ Run all in order", "ev.one_at_a_time": "One suite at a time so the free model tier doesn't reject requests. All takes about 25 minutes."});

Object.assign(DICT.ar, {"disc.type": "النوع", "disc.type_amount": "مبلغ مرة واحدة", "disc.type_percent": "نسبة على كل مادة", "disc.percent": "النسبة (%)", "disc.pct_every": "{n}% على كل مادة", "disc.k.percent": "نسبة دايمة", "disc.lead": "اكتب إيميل الطالب (اللي سجّل بيه في مُعيد). «مبلغ مرة واحدة» بيتخصم من أول مادة يدفعها، ولو المبلغ 600 مادة الترم بتتفتح ببلاش (و350 للكورس الصيفي). «نسبة على كل المواد» بتفضل شغالة على كل مادة لحد ما تلغيها."});
Object.assign(DICT.en, {"disc.type": "Type", "disc.type_amount": "One-time amount", "disc.type_percent": "Percent, every subject", "disc.percent": "Percent (%)", "disc.pct_every": "{n}% off every subject", "disc.k.percent": "Standing percent", "disc.lead": "Enter the student's Mo3ed email. A one-time amount comes off their next payment (600 = a term subject free, 350 = a summer course). A percent applies to every subject until you revoke it."});

const KEY = "mo3ed.lang";
let lang = "ar";
try { const s = localStorage.getItem(KEY); if (s === "en" || s === "ar") lang = s; } catch { /* storage blocked */ }
const listeners = new Set();

function apply() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  // The dashboard keeps its own title (set in host.js); the student site keeps a searchable one.
  if (!/^mo3ed-dashboard\./.test(location.hostname) && !new URLSearchParams(location.search).has("dashboard"))
    document.title = lang === "ar" ? "مُعيد | معيد AI بيشرحلك مواد الكلية بالمصري" : "Mo3ed | AI tutor for your university courses";
}
apply();

export const getLang = () => lang;
export function setLang(l) {
  if (l !== "ar" && l !== "en") return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  apply();
  listeners.forEach((f) => f(l));
}

/** Translate a key, filling {placeholders}. Falls back to Arabic, then to the key itself. */
export function t(key, vars) {
  const v = DICT[lang][key] ?? DICT.ar[key] ?? key;
  if (typeof v !== "string" || !vars) return v;
  return v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
}

export function daysText(n) {
  return n === 1 ? t("days.1") : n === 2 ? t("days.2") : t("days.n", { n });
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" });
}

/** Re-render a component when the language changes. */
export function useLang() {
  const [l, setL] = useState(lang);
  useEffect(() => { listeners.add(setL); return () => listeners.delete(setL); }, []);
  return l;
}

Object.assign(DICT.ar, {"nav.open_site": "افتح المنصة"});
Object.assign(DICT.en, {"nav.open_site": "Open Mo3ed"});
Object.assign(DICT.ar, {"disc.granted_waiting": "اتعمل الخصم. الإيميل ده لسه مش مسجّل، والخصم هيتفعّل لوحده أول ما يعمل حساب بيه.", "disc.s.waiting": "مستني يسجّل", "disc.lead": "اكتب إيميل الطالب، حتى لو لسه ما سجّلش. «مبلغ مرة واحدة» بيتخصم من أول مادة يدفعها، ولو المبلغ 600 مادة الترم بتتفتح ببلاش (و350 للكورس الصيفي). «نسبة على كل المواد» بتفضل شغالة على كل مادة لحد ما تلغيها. لو لسه ما سجّلش، الخصم بيستناه ويتفعّل أول ما يعمل حساب بنفس الإيميل."});
Object.assign(DICT.en, {"disc.granted_waiting": "Discount created. This email isn't registered yet; the discount activates when they sign up with it.", "disc.s.waiting": "Waiting for sign-up", "disc.lead": "Enter the student's email, even if they haven't signed up yet. A one-time amount comes off the first subject they pay for (600 makes a term subject free). A percent applies to every subject until you revoke it. If they haven't signed up, the discount waits and activates when they create an account with that email."});
Object.assign(DICT.ar, {"cal.exams_title": "ضيف امتحاناتك لتقويمك", "cal.all_lead": "أو ضيف كل امتحاناتك وجدول مذاكرتك مرة واحدة، ويتحدّثوا لوحدهم:", "cal.add_short": "ضيفه لجوجل", "cal.hide": "إخفاء من الصفحة الرئيسية", "cal.title": "خلّي مذاكرتك في التقويم بتاعك", "cal.lead": "جدول مذاكرتك وامتحاناتك يظهروا في Google Calendar أو تقويم الموبايل، ويتحدّثوا لوحدهم لما الخطة تتغيّر.", "cal.start": "📅 ضيفها للتقويم", "cal.google": "ضيف لـ Google Calendar", "cal.apple": "آيفون / Outlook", "cal.copy": "انسخ اللينك", "cal.copied": "اتنسخ اللينك.", "cal.copy_failed": "مقدرتش أنسخ. اضغط مطوّل على الزرار وانسخه.", "cal.hour": "بتذاكر الساعة كام؟", "cal.hour_saved": "اتحفظ. المهام هتبدأ في المعاد ده.", "cal.note_refresh": "جوجل بيحدّث التقويمات المشتركة مرة كل كام ساعة، فالتغيير ممكن ياخد يوم عشان يبان. وفعّل الإشعارات للتقويم ده من إعدادات Google Calendar.", "cal.note_private": "اللينك ده خاص بيك، ماتبعتهوش لحد. لو بعته بالغلط:", "cal.reset": "اعمل لينك جديد", "cal.reset_done": "اتعمل لينك جديد والقديم وقف. ضيفه تاني للتقويم.", "cal.add_exam": "ضيف الامتحان لـ Google Calendar", "cal.exam_details": "ربنا يوفقك! خطة المذاكرة:"});
Object.assign(DICT.en, {"cal.exams_title": "Add your exams to your calendar", "cal.all_lead": "Or add all your exams and your study plan at once. They update by themselves:", "cal.add_short": "Add to Google", "cal.hide": "Hide from home", "cal.title": "Put your studying in your calendar", "cal.lead": "Your study schedule and exams show up in Google Calendar or your phone's calendar, and update by themselves when the plan changes.", "cal.start": "📅 Add to calendar", "cal.google": "Add to Google Calendar", "cal.apple": "iPhone / Outlook", "cal.copy": "Copy link", "cal.copied": "Link copied.", "cal.copy_failed": "Couldn't copy. Long-press the button to copy it.", "cal.hour": "When do you study?", "cal.hour_saved": "Saved. Tasks will start at that time.", "cal.note_refresh": "Google refreshes subscribed calendars every few hours, so changes can take up to a day to show. Turn on notifications for this calendar in Google Calendar settings.", "cal.note_private": "This link is private to you; don't share it. If you did by mistake:", "cal.reset": "make a new link", "cal.reset_done": "New link made and the old one stopped. Add it to your calendar again.", "cal.add_exam": "Add the exam to Google Calendar", "cal.exam_details": "Good luck! Study plan:"});
Object.assign(DICT.ar, {"plan.choose": "اختار نوع الاشتراك", "plan.term": "مادة الترم", "plan.summer": "كورس صيفي", "plan.term_until": "مفتوحة لحد {date}", "plan.summer_until": "مفتوحة {n} أسابيع من وقت التأكيد", "terms.title": "مواعيد قفل الترم", "terms.lead": "«مادة الترم» ({term} جنيه) بتفضل مفتوحة لحد آخر الترم، وكل الطلبة بيخلصوا في نفس اليوم. «الكورس الصيفي» ({summer} جنيه) بيتفتح {weeks} أسابيع من وقت التأكيد.", "terms.t1": "آخر الترم الأول", "terms.t2": "آخر الترم التاني (بعد الدور التاني)", "terms.day": "اليوم", "terms.month": "الشهر", "terms.grace": "أقل عدد أيام للي بيدفع قرب آخر الترم", "terms.save": "احفظ", "terms.saved": "اتحفظ.", "terms.now": "لو طالب دفع النهارده، مادته هتفضل مفتوحة لحد {date}."});
Object.assign(DICT.en, {"plan.choose": "Choose a plan", "plan.term": "Term subject", "plan.summer": "Summer course", "plan.term_until": "Open until {date}", "plan.summer_until": "Open for {n} weeks from approval", "terms.title": "Term end dates", "terms.lead": "A term subject (EGP {term}) stays open until the end of the term; everyone's closes the same day. A summer course (EGP {summer}) opens for {weeks} weeks from approval.", "terms.t1": "End of term 1", "terms.t2": "End of term 2 (after resits)", "terms.day": "Day", "terms.month": "Month", "terms.grace": "Minimum days for someone who pays near the end of a term", "terms.save": "Save", "terms.saved": "Saved.", "terms.now": "If a student paid today, their subject would stay open until {date}."});
Object.assign(DICT.ar, {
  "plan.review": "المراجعة النهائية", "plan.bundle3": "باقة 3 مواد", "plan.upgrade": "كمّل للترم",
  "plan.term_what": "كل حاجة: الشرح خطوة بخطوة، والتدريب العملي، واسأل مُعيد، والمراجعة النهائية.",
  "plan.review_what": "ملخص المادة كلها، وامتحانات سنين فاتت، وامتحانات تجريبية، واسأل مُعيد، وخطة الامتحان.",
  "plan.summer_what": "كل حاجة في المادة دي، للكورس الصيفي.",
  "plan.bundle3_what": "بتفتح المادة دي دلوقتي، ومعاك رصيد مادتين تفتحهم في أي وقت في نفس الترم.",
  "plan.upgrade_what": "بتدفع الفرق بس، وتاخد الشرح خطوة بخطوة والتدريب العملي.",
  "plan.opens_on": "بتتفتح يوم {date}، قبل الامتحانات بـ 3 أسابيع", "plan.go_term": "كمّل المادة دي للترم كامل",
  "plan.credits_left": "معاك رصيد {n} مادة من باقة الـ 3 مواد.", "plan.use_credit": "افتح المادة دي من رصيدك",
  "subj.review_only": "المراجعة النهائية مفتوحة لحد {date}. الشرح خطوة بخطوة والتدريب العملي في باقة الترم.", "subj.go_term": "كمّل للترم",
  "err.upgrade_required": "الشرح خطوة بخطوة والتدريب العملي في باقة الترم. تقدر تكمّل وتدفع الفرق بس.",
  "err.review_closed": "المراجعة النهائية بتتفتح قبل الامتحانات بـ 3 أسابيع.", "err.no_credits": "مفيش رصيد مواد متاح.",
  "sum.title": "ملخص المادة", "sum.lead": "ملخص مراجعة لكل محاضرة: أهم النقط والمصطلحات واللي شكله هييجي في الامتحان. بيتعمل مرة واحدة ويتحفظ.",
  "sum.open": "اعرض الملخص", "sum.making": "بيلخّص…", "sum.progress": "بيلخّص الجزء {n} من {total}…", "sum.pages": "صفحة {from}–{to}", "sum.exam": "متوقع في الامتحان:", "sum.print": "اطبع الملخص",
  "bank.title": "امتحانات سنين فاتت", "bank.lead": "امتحانات قديمة راجعناها، من مواقع الجامعات أو من الطلبة. جامعتك الأول.", "bank.same_uni": "جامعتك", "bank.use": "اتدرّب عليه", "bank.about": "شكل الامتحان ومواضيعه", "bank.paper": "افتح الورقة",
  "bank.year": "سنة الامتحان (لو تعرفها)", "bank.share": "شارك الامتحان ده مع الطلبة التانيين (بعد ما نراجعه، ومن غير اسمك)",
  "admin.bank_title": "امتحانات الطلبة المشاركة", "admin.bank_lead": "امتحانات قديمة الطلبة شاركوها. وافق على السليم بس، وصحّح اسم المادة عشان توصل لكل اللي بيذاكروها.", "admin.bank_approve": "وافق", "admin.bank_reject": "ارفض", "admin.bank_none": "مفيش امتحانات مستنية.",
  "terms.review": "المراجعة النهائية بتتفتح يوم", "terms.review_now": "المراجعة: {state} من {opens} لحد {closes}.", "terms.review_open": "مفتوحة", "terms.review_closed": "هتتفتح"
});
Object.assign(DICT.en, {
  "plan.review": "Final review", "plan.bundle3": "3-subject bundle", "plan.upgrade": "Upgrade to term",
  "plan.term_what": "Everything: step-by-step lessons, practical lab, Ask Mo3ed and the final review.",
  "plan.review_what": "Whole-subject summary, past exams, mock exams, Ask Mo3ed and an exam plan.",
  "plan.summer_what": "Everything in this subject, for a summer course.",
  "plan.bundle3_what": "Opens this subject now, plus 2 credits for any other subjects this term.",
  "plan.upgrade_what": "Pay only the difference and get step-by-step lessons and the practical lab.",
  "plan.opens_on": "Opens on {date}, 3 weeks before the exams", "plan.go_term": "Upgrade this subject to the full term",
  "plan.credits_left": "You have {n} subject credit(s) from the 3-subject bundle.", "plan.use_credit": "Open this subject with a credit",
  "subj.review_only": "Final review open until {date}. Step-by-step lessons and the practical lab come with the term package.", "subj.go_term": "Upgrade",
  "err.upgrade_required": "Step-by-step lessons and the practical lab come with the term package. Upgrade and pay just the difference.",
  "err.review_closed": "The final review opens 3 weeks before the exams.", "err.no_credits": "No subject credits left.",
  "sum.title": "Subject summary", "sum.lead": "A revision summary of each lecture: key points, terms and likely exam topics. Made once and saved.",
  "sum.open": "Show summary", "sum.making": "Summarising…", "sum.progress": "Summarising part {n} of {total}…", "sum.pages": "pp. {from}–{to}", "sum.exam": "Likely in the exam:", "sum.print": "Print summary",
  "bank.title": "Past exams", "bank.lead": "Old exams we reviewed, from university sites or students. Your university first.", "bank.same_uni": "Your university", "bank.use": "Practise", "bank.about": "What it covers", "bank.paper": "Open the paper",
  "bank.year": "Exam year (if you know it)", "bank.share": "Share this exam with other students (after review, without your name)",
  "admin.bank_title": "Shared student exams", "admin.bank_lead": "Old exams students shared. Approve only good ones, and fix the subject name so it reaches everyone studying it.", "admin.bank_approve": "Approve", "admin.bank_reject": "Reject", "admin.bank_none": "No exams waiting.",
  "terms.review": "Final review opens on", "terms.review_now": "Review: {state} from {opens} to {closes}.", "terms.review_open": "open", "terms.review_closed": "opens"
});
Object.assign(DICT.ar, {"terms.review_t1": "المراجعة النهائية للترم الأول بتتفتح يوم", "terms.review_t2": "المراجعة النهائية للترم التاني بتتفتح يوم", "admin.bank_text": "نص الامتحان"});
Object.assign(DICT.en, {"terms.review_t1": "Term 1 final review opens on", "terms.review_t2": "Term 2 final review opens on", "admin.bank_text": "Exam text"});
Object.assign(DICT.ar, {
  "wel.title": "أهلًا بيك في مُعيد! كده بتستخدمه", "wel.lead": "مُعيد بيشرحلك محاضراتك انت، خطوة بخطوة وبالمصري. خمس خطوات وتبدأ:",
  "wel.s1": "1. ضيف مادة", "wel.s1_d": "اكتب اسمها زي ما هو في جدولك (مثلًا Data Structures).",
  "wel.s2": "2. ارفع محاضراتها جوّه المادة", "wel.s2_d": "PDF، أو صوّر الورق بالموبايل.",
  "wel.s3": "3. افتح المحاضرة واختار الجزء", "wel.s3_d": "الدرس بيبدأ بسؤال تخمين (مش لازم تجاوب)، بعده دوس «ابدأ الشرح» ومُعيد هيشرحلك بالصوت على السبورة، وبعدين سؤال فهم وملخص.",
  "wel.s4": "4. اسأل وصوّر وذاكر للامتحان", "wel.s4_d": "اسأل مُعيد، صوّر مسألة من السبورة، وضيف ميعاد امتحانك عشان يعملك خطة مذاكرة يوم بيوم.",
  "wel.s5": "5. أول أسبوع ببلاش", "wel.s5_d": "كل المميزات مفتوحة أسبوع، لحد 15 درس و40 سؤال. بعده اشتراك واحد بيفتح كل موادك لآخر الترم.",
  "wel.tip": "حسابك بيشتغل على جهاز واحد في نفس الوقت. لو فتحت من جهاز تاني، الأولاني بيخرج.",
  "wel.ok": "تمام، يلا نبدأ", "wel.how": "إزاي أستخدم مُعيد؟",
  "admin.via_email": "إيميل", "admin.no_profile": "لسه ما كمّلش بياناته (الجامعة والكلية)."
});
Object.assign(DICT.en, {
  "wel.title": "Welcome to Mo3ed! Here's how it works", "wel.lead": "Mo3ed explains your own lectures step by step. Five steps to start:",
  "wel.s1": "1. Add a subject", "wel.s1_d": "Name it as it appears on your timetable (e.g. Data Structures).",
  "wel.s2": "2. Upload its lectures inside the subject", "wel.s2_d": "PDF, or photograph the pages with your phone.",
  "wel.s3": "3. Open a lecture and pick a part", "wel.s3_d": "Each lesson starts with a guess question (answering is optional), then tap \"Start the explanation\" for a voiced board explanation, then a check question and a summary.",
  "wel.s4": "4. Ask, snap and prepare for exams", "wel.s4_d": "Ask Mo3ed, snap a problem from the board, and add your exam date for a day-by-day study plan.",
  "wel.s5": "5. Your first week is free", "wel.s5_d": "Every feature is open for a week, up to 15 lessons and 40 questions. Then one subscription opens all your subjects until the end of the term.",
  "wel.tip": "Your account works on one device at a time. Opening it on another device signs the first one out.",
  "wel.ok": "Got it, let's start", "wel.how": "How does Mo3ed work?",
  "admin.via_email": "Email", "admin.no_profile": "Hasn't finished their profile (university and faculty) yet."
});
Object.assign(DICT.ar, {"lesson.read_only": "المادة اتقفلت، بس الدرس ده اتشرحلك قبل كده فتقدر تقراه. الأسئلة والشرح الجديد والتدريب محتاجين تفتح المادة."});
Object.assign(DICT.en, {"lesson.read_only": "This subject is closed, but you studied this lesson before, so you can read it. Questions, new lessons and practice need the subject unlocked."});
Object.assign(DICT.ar, {"stl.title": "كل الطلبة المسجلين", "stl.ph": "دوّر بالاسم أو الإيميل أو الجامعة", "stl.total": "{n} طالب", "stl.name": "الاسم", "stl.email": "الإيميل", "stl.uni": "الجامعة والكلية", "stl.year": "السنة", "stl.joined": "سجّل", "stl.paid": "مواد مدفوعة", "stl.more": "عرض أكتر", "stl.none": "مفيش طلبة.", "stl.details": "تفاصيل"});
Object.assign(DICT.en, {"stl.title": "All registered students", "stl.ph": "Search by name, email or university", "stl.total": "{n} students", "stl.name": "Name", "stl.email": "Email", "stl.uni": "University & faculty", "stl.year": "Year", "stl.joined": "Joined", "stl.paid": "Paid subjects", "stl.more": "Show more", "stl.none": "No students.", "stl.details": "Details"});
Object.assign(DICT.ar, {"live.title": "لايف والزوار", "live.now": "فاتحين دلوقتي", "live.now_note": "طلبة مسجلين، آخر 3 دقايق · بيتحدث كل 30 ثانية", "live.today": "فتحوا النهارده", "live.week": "{n} في آخر 7 أيام", "live.visitors_today": "زوار النهارده", "live.visitors_note": "كل اللي فتحوا الموقع، مسجلين وغير مسجلين", "live.visitors_range": "زوار آخر 7 أيام", "live.visitors_30": "{n} في آخر 30 يوم", "live.chart": "الزوار في آخر 14 يوم", "live.bar": "{day}: {v} زائر، {a} طالب فتح", "live.who": "مين فاتح دلوقتي", "live.nobody": "مفيش حد فاتح دلوقتي."});
Object.assign(DICT.en, {"live.title": "Live & visitors", "live.now": "Online now", "live.now_note": "Signed-in students, last 3 minutes · refreshes every 30s", "live.today": "Opened today", "live.week": "{n} in the last 7 days", "live.visitors_today": "Visitors today", "live.visitors_note": "Everyone who opened the site, signed in or not", "live.visitors_range": "Visitors, last 7 days", "live.visitors_30": "{n} in the last 30 days", "live.chart": "Visitors, last 14 days", "live.bar": "{day}: {v} visitors, {a} students opened", "live.who": "Who's online", "live.nobody": "Nobody is online right now."});
Object.assign(DICT.ar, {"stl.subjects": "مواد", "stl.docs": "محاضرات", "stl.parts": "أجزاء ذاكرها", "stl.questions": "أسئلة", "stl.last": "آخر ظهور"});
Object.assign(DICT.en, {"stl.subjects": "Subjects", "stl.docs": "Lectures", "stl.parts": "Parts studied", "stl.questions": "Questions", "stl.last": "Last seen"});
Object.assign(DICT.ar, {"crm.title": "الطلبة (CRM)", "crm.search": "دوّر بالاسم أو الإيميل أو الجامعة أو الموبايل أو التاج", "crm.f_stage": "كل المراحل", "crm.f_uni": "كل الجامعات", "crm.f_year": "كل السنين", "crm.f_tag": "كل التاجات", "crm.view": "طريقة العرض", "crm.board": "مراحل", "crm.table": "جدول", "crm.export": "تنزيل Excel", "crm.showing": "ظاهر {n} طالب", "crm.stage_col": "المرحلة", "crm.stage.new": "سجّل وما بدأش", "crm.stage.trial": "في الأسبوع المجاني", "crm.stage.trial_ending": "التجربة هتخلص", "crm.stage.trial_over": "التجربة خلصت وما دفعش", "crm.stage.paid": "مشترك", "crm.stage.expired": "اشتراكه خلص", "crm.hint.new": "لسه ما رفعش محاضرات ولا ذاكر", "crm.hint.trial": "بيستخدم المنصة في أسبوعه المجاني", "crm.hint.trial_ending": "فاضل أقل من يومين على التجربة", "crm.hint.trial_over": "أنسب وقت تكلمه عن الاشتراك", "crm.hint.paid": "عنده مادة مدفوعة شغالة", "crm.hint.expired": "كان مشترك واشتراكه خلص", "crm.due": "متابعات النهارده", "crm.due_n": "عندك {n} متابعة النهارده", "crm.no_profile": "لسه ما كمّلش بياناته", "crm.trial_ends": "التجربة بتخلص {d}", "crm.contact": "تواصل معاه", "crm.whatsapp": "واتساب", "crm.email": "إيميل", "crm.copy": "انسخ الرسالة", "crm.copied": "اتنسخت", "crm.no_phone": "مفيش رقم، اكتبه تحت عشان يظهر زرار الواتساب", "crm.mail_subject": "مُعيد", "crm.phone": "الموبايل", "crm.tags": "التاجات", "crm.tags_ph": "مثلاً: مهتم، سفير دفعة", "crm.follow_up": "ميعاد المتابعة", "crm.follow_note": "هتكلمه في إيه", "crm.follow_ph": "مثلاً: كلمه عن باقة الترم", "crm.save": "احفظ", "crm.clear_follow": "شيل المتابعة", "crm.notes": "ملاحظات", "crm.note_ph": "اكتب ملاحظة (مثلاً: كلمته وقال هيدفع الخميس)", "crm.add": "ضيف", "crm.no_notes": "مفيش ملاحظات لسه.", "crm.delete_note": "امسح الملاحظة", "crm.close": "اقفل", "crm.msg.new": "أهلاً {name} 👋 أنا هشام من مُعيد. شفتك سجلت ولسه ما جربتش، ارفع أول محاضرة PDF ومُعيد هيشرحهالك بالمصري خطوة بخطوة. أسبوعك المجاني شغال: {site}", "crm.msg.trial": "أهلاً {name} 👋 أنا هشام من مُعيد. إيه رأيك في الشرح لحد دلوقتي؟ لو في أي حاجة مش عاجباك أو محتاج مساعدة قولّي.", "crm.msg.trial_ending": "أهلاً {name} 👋 أسبوعك المجاني في مُعيد قرب يخلص. لو حابب تكمّل، المادة بـ 600 للترم كله، والمراجعة النهائية بـ 350. افتحها من هنا: {site}", "crm.msg.trial_over": "أهلاً {name} 👋 أسبوعك المجاني في مُعيد خلص. لو حابب تكمّل مذاكرة قبل الامتحانات، المادة بـ 600 للترم والمراجعة النهائية بـ 350: {site}", "crm.msg.paid": "أهلاً {name} 👋 شكراً إنك مشترك في مُعيد! لو عندك أي ملاحظة على الشرح أو محتاج حاجة قولّي.", "crm.msg.expired": "أهلاً {name} 👋 اشتراكك في مُعيد خلص. لو محتاج تذاكر الترم ده، تقدر تفتح المادة تاني من هنا: {site}"});
Object.assign(DICT.en, {"crm.title": "Students (CRM)", "crm.search": "Search name, email, university, phone or tag", "crm.f_stage": "All stages", "crm.f_uni": "All universities", "crm.f_year": "All years", "crm.f_tag": "All tags", "crm.view": "View", "crm.board": "Stages", "crm.table": "Table", "crm.export": "Download Excel", "crm.showing": "Showing {n} students", "crm.stage_col": "Stage", "crm.stage.new": "Registered, not started", "crm.stage.trial": "In free week", "crm.stage.trial_ending": "Trial ending", "crm.stage.trial_over": "Trial over, not paid", "crm.stage.paid": "Subscribed", "crm.stage.expired": "Subscription ended", "crm.hint.new": "No lectures uploaded or studied yet", "crm.hint.trial": "Using the platform in their free week", "crm.hint.trial_ending": "Less than 2 days of trial left", "crm.hint.trial_over": "Best time to talk about subscribing", "crm.hint.paid": "Has an active paid subject", "crm.hint.expired": "Was subscribed, now ended", "crm.due": "Follow-ups due", "crm.due_n": "{n} follow-ups due today", "crm.no_profile": "Profile not finished", "crm.trial_ends": "Trial ends {d}", "crm.contact": "Contact", "crm.whatsapp": "WhatsApp", "crm.email": "Email", "crm.copy": "Copy message", "crm.copied": "Copied", "crm.no_phone": "No phone yet — add it below to get a WhatsApp button", "crm.mail_subject": "Mo3ed", "crm.phone": "Phone", "crm.tags": "Tags", "crm.tags_ph": "e.g. interested, class ambassador", "crm.follow_up": "Follow-up date", "crm.follow_note": "What about", "crm.follow_ph": "e.g. talk about the term plan", "crm.save": "Save", "crm.clear_follow": "Clear follow-up", "crm.notes": "Notes", "crm.note_ph": "Write a note (e.g. called, will pay Thursday)", "crm.add": "Add", "crm.no_notes": "No notes yet.", "crm.delete_note": "Delete note", "crm.close": "Close", "crm.msg.new": "أهلاً {name} 👋 أنا هشام من مُعيد. شفتك سجلت ولسه ما جربتش، ارفع أول محاضرة PDF ومُعيد هيشرحهالك بالمصري خطوة بخطوة. أسبوعك المجاني شغال: {site}", "crm.msg.trial": "أهلاً {name} 👋 أنا هشام من مُعيد. إيه رأيك في الشرح لحد دلوقتي؟ لو في أي حاجة مش عاجباك أو محتاج مساعدة قولّي.", "crm.msg.trial_ending": "أهلاً {name} 👋 أسبوعك المجاني في مُعيد قرب يخلص. لو حابب تكمّل، المادة بـ 600 للترم كله، والمراجعة النهائية بـ 350. افتحها من هنا: {site}", "crm.msg.trial_over": "أهلاً {name} 👋 أسبوعك المجاني في مُعيد خلص. لو حابب تكمّل مذاكرة قبل الامتحانات، المادة بـ 600 للترم والمراجعة النهائية بـ 350: {site}", "crm.msg.paid": "أهلاً {name} 👋 شكراً إنك مشترك في مُعيد! لو عندك أي ملاحظة على الشرح أو محتاج حاجة قولّي.", "crm.msg.expired": "أهلاً {name} 👋 اشتراكك في مُعيد خلص. لو محتاج تذاكر الترم ده، تقدر تفتح المادة تاني من هنا: {site}"});
Object.assign(DICT.ar, {"onb.phone": "رقم الواتساب", "onb.phone_hint": "عشان نبعتلك لو في حاجة تخص حسابك أو اشتراكك. مش هيظهر لأي حد.", "onb.phone_bad": "اكتب رقم موبايل مصري صح، 11 رقم بيبدأ بـ 01.", "onb.phone_title": "خطوة أخيرة: رقم الواتساب", "onb.phone_lead": "ضفنا خانة رقم الواتساب عشان نقدر نوصلك لو في حاجة تخص حسابك أو اشتراكك. اكتبه مرة واحدة وكمّل."});
Object.assign(DICT.en, {"onb.phone": "WhatsApp number", "onb.phone_hint": "So we can reach you about your account or subscription. It isn't shown to anyone.", "onb.phone_bad": "Enter a valid Egyptian mobile: 11 digits starting with 01.", "onb.phone_title": "One last step: your WhatsApp number", "onb.phone_lead": "We added a WhatsApp number field so we can reach you about your account or subscription. Add it once and continue."});
Object.assign(DICT.ar, {"lesson.part_named": "{n}: {title} (صفحة {pages})", "lesson.lecture_line": "مكتوبة في محاضرتك كده", "lesson.means": "يعني:", "lesson.english_help": "مساعدة في الإنجليزي", "ev.m.terms_explained_rate": "معنى المصطلح جنبه", "lesson.terms": "كلمات الخطوة دي", "ev.m.english_rate": "فيه جملة المحاضرة بالإنجليزي", "ev.m.translation_rate": "معنى الإنجليزي صح", "ev.m.by_idea_rate": "بيشرح فكرة فكرة"});
Object.assign(DICT.en, {"lesson.part_named": "{n}: {title} (pages {pages})", "lesson.lecture_line": "In your lecture it's written like this", "lesson.means": "Meaning:", "lesson.english_help": "English help", "ev.m.terms_explained_rate": "Terms explained inline", "lesson.terms": "Words in this step", "ev.m.english_rate": "Quotes the lecture's English", "ev.m.translation_rate": "English meaning is right", "ev.m.by_idea_rate": "Explains idea by idea"});
Object.assign(DICT.ar, {"kd.vs_title": "المسجلين اللي دخلوا", "kd.vs_note": "اللي ما عملش حساب ملوش اسم ولا إيميل عندنا. والعدد هنا ممكن يختلف عن جدول الزوار: هنا بنعد الطلبة، وهناك بنعد الأجهزة.", "kd.vs_empty": "مفيش طلبة مسجلين دخلوا في الفترة دي.", "kd.all_days": "كل الأيام", "kd.came_on": "دخل يوم", "kd.open": "شوف التفاصيل", "kd.student": "الطالب", "kd.subject": "المادة", "kd.paid": "دفع", "kd.instead_of": "بدل {n} (بخصم)", "kd.date": "التاريخ", "kd.university": "الجامعة", "kd.lessons": "الدروس", "kd.questions": "الأسئلة", "kd.cost": "التكلفة (تقديري)", "kd.trial_ends": "التجربة بتخلص", "kd.state": "الحالة", "kd.subscribed": "مشترك", "kd.not_subscribed": "لسه ما اشتركش", "kd.last_seen": "آخر ظهور", "kd.days": "أيام الدخول", "kd.days_of_7": "{n} من 7", "kd.day": "اليوم", "kd.visitors": "الزوار", "kd.signed_in": "مسجلين", "kd.anonymous": "غير مسجلين", "kd.new": "أول مرة يدخلوا", "kd.returning": "رجعوا تاني", "kd.uni_share": "حصة الجامعات", "kd.empty": "مفيش بيانات في الفترة دي.", "kd.first": "ظاهر أول {n} من {total}.", "kd.what.revenue": "كل طلبات الدفع اللي اتوافق عليها في آخر {n} يوم. اللي اتفتح بخصم كامل بيظهر بـ 0 جنيه.", "kd.what.new_subs": "كل مادة اتفتحت في آخر {n} يوم، بفلوس أو بخصم كامل.", "kd.what.net": "الدخل ناقص تكلفة الـ AI وحصة الجامعات في آخر {n} يوم، وتحتهم طلبات الدفع.", "kd.what.trial_now": "سجلوا من أقل من 7 أيام ولسه ما اشتركوش.", "kd.what.conversion": "كل اللي أسبوعهم المجاني خلص في آخر {n} يوم، ومين فيهم اشترك.", "kd.what.ai_cost": "استهلاك كل طالب من الـ AI في آخر {n} يوم. التكلفة تقديرية من عدد الدروس والأسئلة.", "kd.what.ai_today": "استهلاك كل طالب من الـ AI النهارده.", "kd.what.lessons_today": "مين شرح دروس النهارده.", "kd.what.signed": "كل اللي سجلوا في آخر {n} يوم.", "kd.what.started": "سجلوا في آخر {n} يوم وفتحوا درس واحد على الأقل.", "kd.what.trial_done": "سجلوا في آخر {n} يوم وأسبوعهم المجاني خلص.", "kd.what.subscribed": "سجلوا في آخر {n} يوم واشتركوا.", "kd.what.online": "طلبة فاتحين المنصة في آخر 3 دقايق.", "kd.what.active_today": "الطلبة المسجلين اللي فتحوا المنصة النهارده.", "kd.what.visitors_today": "الزوار بيتعدّوا من غير أسماء، حفاظًا على خصوصيتهم. أسماء المسجلين في «فتحوا النهارده».", "kd.what.visitors_7d": "الزوار يوم بيوم. الشخص بيتعد مرة واحدة في الإجمالي حتى لو دخل كذا يوم، فمجموع الأيام ممكن يزيد عن الرقم.", "disc.type_free": "مادة ببلاش", "disc.type_amount": "مبلغ من كل مادة", "disc.type_percent": "نسبة", "disc.subjects": "على كام مادة", "disc.category": "نوع الباقة", "disc.any": "أي مادة", "disc.n.1": "مادة واحدة", "disc.n.2": "مادتين", "disc.n.3": "{n} مواد", "disc.n.all": "كل المواد", "disc.free": "ببلاش", "disc.left": "باقي {n}", "disc.will": "الطالب هياخد: {off} · {on}", "disc.k.percent_once": "شخصي", "disc.lead": "اكتب إيميل الطالب، حتى لو لسه ما سجّلش، واختار الخصم وعلى كام مادة ونوع الباقة. الخصم بيتطبق لوحده لما يفتح مادة، وكل مادة بتاخد خصم واحد من العدد. «كل المواد» بتفضل شغالة لحد ما تلغيها. باقة الـ 3 مواد بتتخصم بس لو اخترتها بنفسك أو اخترت «كل المواد»."});
Object.assign(DICT.en, {"kd.vs_title": "Signed-up students who came", "kd.vs_note": "People without an account have no name or email here. The count can differ from the visitors table: this counts students, that counts devices.", "kd.vs_empty": "No signed-up students came in this period.", "kd.all_days": "All days", "kd.came_on": "Came on", "kd.open": "See details", "kd.student": "Student", "kd.subject": "Subject", "kd.paid": "Paid", "kd.instead_of": "instead of {n} (discount)", "kd.date": "Date", "kd.university": "University", "kd.lessons": "Lessons", "kd.questions": "Questions", "kd.cost": "Cost (estimate)", "kd.trial_ends": "Trial ends", "kd.state": "Status", "kd.subscribed": "Subscribed", "kd.not_subscribed": "Not yet", "kd.last_seen": "Last seen", "kd.days": "Days active", "kd.days_of_7": "{n} of 7", "kd.day": "Day", "kd.visitors": "Visitors", "kd.signed_in": "Signed in", "kd.anonymous": "Not signed in", "kd.new": "First visit", "kd.returning": "Came back", "kd.uni_share": "Universities' share", "kd.empty": "Nothing in this period.", "kd.first": "Showing the first {n} of {total}.", "kd.what.revenue": "Every payment approved in the last {n} days. Fully discounted ones show 0.", "kd.what.new_subs": "Every subject opened in the last {n} days, paid or fully discounted.", "kd.what.net": "Revenue minus AI cost and the universities' share over the last {n} days, then the payments.", "kd.what.trial_now": "Signed up less than 7 days ago and not subscribed yet.", "kd.what.conversion": "Everyone whose free week ended in the last {n} days, and who subscribed.", "kd.what.ai_cost": "Each student's AI use in the last {n} days. Cost is estimated from lessons and questions.", "kd.what.ai_today": "Each student's AI use today.", "kd.what.lessons_today": "Who had lessons explained today.", "kd.what.signed": "Everyone who signed up in the last {n} days.", "kd.what.started": "Signed up in the last {n} days and opened at least one lesson.", "kd.what.trial_done": "Signed up in the last {n} days and finished the free week.", "kd.what.subscribed": "Signed up in the last {n} days and subscribed.", "kd.what.online": "Students on the platform in the last 3 minutes.", "kd.what.active_today": "Registered students who opened the platform today.", "kd.what.visitors_today": "Visitors are counted without names, for their privacy. Registered students are under \"Opened today\".", "kd.what.visitors_7d": "Visitors day by day. The total counts a person once even if they came on several days, so the days can add up to more.", "disc.type_free": "Free subject", "disc.type_amount": "Amount off each subject", "disc.type_percent": "Percent", "disc.subjects": "How many subjects", "disc.category": "Package", "disc.any": "Any subject", "disc.n.1": "1 subject", "disc.n.2": "2 subjects", "disc.n.3": "{n} subjects", "disc.n.all": "Every subject", "disc.free": "Free", "disc.left": "{n} left", "disc.will": "The student gets: {off} · {on}", "disc.k.percent_once": "Personal", "disc.lead": "Enter the student's email, even before they sign up, then choose the discount, how many subjects and the package. It applies by itself when they open a subject, one per subject. \"Every subject\" stays on until you revoke it. The 3-subject bundle is discounted only if you pick it or pick \"Every subject\"."});
Object.assign(DICT.ar, {"disc.revoked_msg": "اتلغى الخصم."});
Object.assign(DICT.en, {"disc.revoked_msg": "Discount revoked."});
Object.assign(DICT.ar, {"disc.off": "الخصم"});
Object.assign(DICT.en, {"disc.off": "Discount"});
Object.assign(DICT.ar, {"ev.m.terms_explained_rate": "المصطلحات معناها جنبها"});

// ---------- automatic emails (dashboard card + unsubscribe page) ----------
Object.assign(DICT.ar, {"em.title": "إيميلات تلقائية للطلبة", "em.lead": "رسالة للي سجّل وما بدأش بعد يوم، ورسالة قبل ما الأسبوع المجاني يخلص بيومين. كل رسالة بتتبعت مرة واحدة، الساعة 5 العصر.", "em.not_ready": "ناقص مفتاح خدمة الإيميل.", "em.on": "شغالة", "em.off": "مقفولة", "em.counts": "اتبعت {sent}، فشل {failed}، وقفوا الإيميلات {stopped}", "em.test": "ابعتلي تجربة", "em.tested": "اتبعتلك الرسالتين على إيميلك.", "em.turn_on": "شغّل الإيميلات", "em.turn_off": "اقفل الإيميلات", "em.saved": "اتحفظ.", "err.email_not_ready": "ناقص مفتاح خدمة الإيميل.", "err.email_failed": "الإيميل ما اتبعتش. اتأكد من المفتاح ومن تفعيل الدومين.", "un.title": "إيقاف إيميلات مُعيد", "un.lead": "مش هنبعتلك رسايل تذكير تاني. إيميلات الحساب نفسه، زي تغيير الباسورد، هتفضل توصلك.", "un.btn": "أيوه، وقّف الإيميلات", "un.done": "تمام، وقفنا الإيميلات", "un.done_lead": "مش هتوصلك رسايل تذكير تاني.", "un.home": "روح لمُعيد"});
Object.assign(DICT.en, {"em.title": "Automatic student emails", "em.lead": "One email a day after sign-up to students who haven't started, and one two days before the free week ends. Each is sent once, at 5 pm.", "em.not_ready": "The email service key is missing.", "em.on": "On", "em.off": "Off", "em.counts": "Sent {sent}, failed {failed}, unsubscribed {stopped}", "em.test": "Send me a sample", "em.tested": "Both emails were sent to your address.", "em.turn_on": "Turn emails on", "em.turn_off": "Turn emails off", "em.saved": "Saved.", "err.email_not_ready": "The email service key is missing.", "err.email_failed": "The email was not sent. Check the key and the domain setup.", "un.title": "Stop emails from Mo3ed", "un.lead": "We won't send you reminders again. Account emails, such as password resets, will still arrive.", "un.btn": "Yes, stop the emails", "un.done": "Done, emails are off", "un.done_lead": "You won't get reminders again.", "un.home": "Go to Mo3ed"});

// ---------- start-of-term email campaign (dashboard card) ----------
Object.assign(DICT.ar, {"em.c_draft": "لسه ما اتجدولتش", "em.c_scheduled": "هتتبعت يوم {date}", "em.c_done": "اتبعتت", "em.c_day": "يوم الإرسال", "em.c_schedule": "جدول الإرسال", "em.c_cancel": "إلغاء الجدولة", "em.c_tested": "اتبعتلك الرسالة على إيميلك.", "err.bad_date": "اختار يوم من بكرة لحد 10 شهور قدام."});
Object.assign(DICT.en, {"em.c_draft": "Not scheduled yet", "em.c_scheduled": "Will be sent on {date}", "em.c_done": "Sent", "em.c_day": "Send on", "em.c_schedule": "Schedule", "em.c_cancel": "Cancel the schedule", "em.c_tested": "The email was sent to your address.", "err.bad_date": "Pick a day from tomorrow up to 10 months ahead."});
Object.assign(DICT.ar, {"em.review_t1_2027": "المراجعة النهائية، الترم الأول", "em.review_t1_2027_lead": "قبل الامتحانات، الساعة 5 العصر. للي معندوش مادة ترم أو مراجعة مفتوحة.", "em.term2_2027": "بداية الترم التاني", "em.term2_2027_lead": "لكل المسجلين، الساعة 5 العصر. اللي أسبوعه المجاني خلص بياخد أسبوع جديد معاها. بعد ما تخلص، الرسايل التلقائية بتشتغل لوحدها.", "em.review_t2_2027": "المراجعة النهائية، الترم التاني", "em.review_t2_2027_lead": "قبل الامتحانات، الساعة 5 العصر. للي معندوش مادة ترم أو مراجعة مفتوحة.", "em.summer_2027": "الكورس الصيفي", "em.summer_2027_lead": "لكل المسجلين، الساعة 5 العصر."});
Object.assign(DICT.en, {"em.review_t1_2027": "Final review, first term", "em.review_t1_2027_lead": "Before the exams, at 5 pm. For students with no open term or review subject.", "em.term2_2027": "Start of the second term", "em.term2_2027_lead": "To every registered student, at 5 pm. Students whose free week is over get a new one with it. When it finishes, the automatic emails turn on by themselves.", "em.review_t2_2027": "Final review, second term", "em.review_t2_2027_lead": "Before the exams, at 5 pm. For students with no open term or review subject.", "em.summer_2027": "Summer course", "em.summer_2027_lead": "To every registered student, at 5 pm."});
Object.assign(DICT.ar, {"em.log": "اتبعتت لمين؟", "em.log_none": "لسه ما اتبعتش أي رسالة للطلبة.", "em.log_all": "كل الرسايل", "em.log_student": "الطالب", "em.log_kind": "نوع الرسالة", "em.log_status": "الحالة", "em.log_at": "الميعاد", "em.start": "ابدأ أول درس", "em.trial_ending": "الأسبوع المجاني قرّب يخلص", "em.s_sent": "✓ اتبعتت", "em.s_failed": "✕ ما اتبعتتش", "em.s_sending": "بتتبعت"});
Object.assign(DICT.en, {"em.log": "Who got what?", "em.log_none": "No email has been sent to students yet.", "em.log_all": "All emails", "em.log_student": "Student", "em.log_kind": "Email", "em.log_status": "Status", "em.log_at": "Sent at", "em.start": "Start your first lesson", "em.trial_ending": "Free week ending", "em.s_sent": "✓ Sent", "em.s_failed": "✕ Failed", "em.s_sending": "Sending"});

// ---------- student memory ----------
Object.assign(DICT.ar, {"mem.title": "مُعيد فاكر عنك إيه", "mem.lead": "الأسئلة اللي غلطت فيها، عشان مُعيد يفكّرك بيها. إنت بس اللي بتشوفها.", "mem.empty": "مفيش غلطات محفوظة. لما تغلط في سؤال، هتلاقيه هنا لحد ما تجاوبه صح.", "mem.count": "لسه مفتوحة: {open} · اتصلّحت: {fixed}", "mem.open": "لسه", "mem.fixed": "اتصلّحت", "mem.part": "جزء من المحاضرة", "mem.picked": "اخترت:", "mem.right": "الصح:", "mem.study": "ذاكر الجزء ده", "mem.erase": "امسح", "mem.erase_all": "امسح الكل", "mem.erase_all_confirm": "نمسح كل الغلطات المحفوظة؟ مش هينفع نرجّعها.", "mem.erased": "اتمسحت.", "mem.erased_all": "اتمسحت كلها.", "mem.erase_note": "المسح بيشيل الغلطات دي بس. مستواك ومراجعاتك بيفضلوا زي ما هم.", "mem.hint": "فاكر السؤال ده؟", "mem.hint_picked": "اخترت", "mem.hint_right": "والصح", "mem.see": "كل غلطاتك", "ms.title": "ذاكرة الطالب", "ms.lead": "من الغلطات اللي الطلبة اتسألوا فيها تاني خلال 14 يوم، كام واحدة جاوبوها صح. الهدف {n}%.", "ms.before": "قبل الذاكرة:", "ms.after": "بعد الذاكرة:", "ms.line": "{pct}% ({right} من {asked})", "ms.none": "لسه مفيش قياس. عدد الغلطات: {n}", "ev.s.memory": "ذاكرة الطالب", "ev.d.memory": "9 أسئلة لطالب غلط قبل كده. الذاكرة بتدخل في إجابات الطلبة بس لما الاختبار ده ينجح.", "ev.m.link_correct_rate": "ربط بالغلطة في مكانها", "ev.m.wrong_taught": "قال الغلط على إنه صح"});
Object.assign(DICT.en, {"mem.title": "What Mo3ed remembers", "mem.lead": "Questions you got wrong, so Mo3ed can remind you. Only you can see them.", "mem.empty": "No saved mistakes. When you get a question wrong, it stays here until you answer it right.", "mem.count": "Still open: {open} · Fixed: {fixed}", "mem.open": "Open", "mem.fixed": "Fixed", "mem.part": "A lecture part", "mem.picked": "You picked:", "mem.right": "Right answer:", "mem.study": "Study this part", "mem.erase": "Erase", "mem.erase_all": "Erase all", "mem.erase_all_confirm": "Erase all saved mistakes? This can't be undone.", "mem.erased": "Erased.", "mem.erased_all": "All erased.", "mem.erase_note": "This erases only these mistakes. Your level and reviews stay as they are.", "mem.hint": "Remember this one?", "mem.hint_picked": "You picked", "mem.hint_right": "the right answer is", "mem.see": "All your mistakes", "ms.title": "Student memory", "ms.lead": "Of the mistakes students were asked about again within 14 days, how many they got right. Target {n}%.", "ms.before": "Before memory:", "ms.after": "With memory:", "ms.line": "{pct}% ({right} of {asked})", "ms.none": "Nothing to measure yet. Mistakes: {n}", "ev.s.memory": "Student memory", "ev.d.memory": "9 questions from a student with earlier mistakes. Memory is used in students' answers only while this passes.", "ev.m.link_correct_rate": "Links to the mistake when it should", "ev.m.wrong_taught": "Taught the wrong pick"});
Object.assign(DICT.ar, {"ev.m.check_present_rate": "فيه سؤال فهم"});
Object.assign(DICT.en, {"ev.m.check_present_rate": "Has a quiz question"});
// 2026-12-30: one subscription for all subjects, usage limits, online payment, AI cost. These replace the per-subject wording above.
Object.assign(DICT.ar, {"pay.unlock": "افتح كل موادك", "subj.ended": "تجربتك خلصت. اشترك عشان تكمّل شرح محاضراتك.", "err.payment_required": "خلص أسبوع التجربة المجانية. اشترك عشان تكمّل الشرح.", "pay.valid": "بعد ما تبعت التحويل، هنراجعه ونفتحلك الاشتراك في أقل من 24 ساعة. لو مابعتّش بيانات التحويل خلال 48 ساعة من دلوقتي، الطلب بيتلغي وتقدر تعمل طلب جديد.", "pay.review_body": "استلمنا بيانات التحويل للطلب {ref}. هنراجعها ونفتحلك الاشتراك في أقل من 24 ساعة، وهتلاقيه مفتوح هنا لوحده.", "pay.free": "الخصم بيغطي السعر كله. اختار أي طريقة وهيتفتح على طول من غير تحويل.", "pay.easykash": "كارت أو محفظة أو فوري (بيتفتح على طول)", "pay.online_title": "ادفع {amount} جنيه أونلاين", "pay.online_body": "الدفع على صفحة إيزي كاش. لو دفعت خلاص، دوس «اتأكد من الدفع» والاشتراك هيتفتح.", "pay.online_go": "كمّل الدفع", "pay.online_check": "اتأكد من الدفع", "pay.not_yet": "الدفع لسه ما وصلناش. لو دفعت في فوري، ممكن ياخد كام دقيقة.", "pay.other_way": "اختار طريقة دفع تانية", "err.online_down": "صفحة الدفع الأونلاين مش شغالة دلوقتي. جرّب بعد شوية، أو حوّل فودافون كاش أو إنستا باي.", "plan.term": "الترم كله، كل موادك", "plan.review": "المراجعة النهائية، كل موادك", "plan.summer": "كورس صيفي، المادة دي بس", "plan.term_what": "كل حاجة في كل موادك، واللي تضيفها بعدين: الشرح، والتدريب العملي، واسأل مُعيد، والمراجعة النهائية.", "plan.review_what": "ملخص لكل مادة، وامتحانات سنين فاتت، وامتحانات تجريبية، واسأل مُعيد، وخطة الامتحان.", "plan.term_until": "مفتوح لحد {date}", "plan.launch": "سعر البداية لأول المشتركين، فاضل {n} مكان", "plan.go_term": "كمّل للترم كله بكل موادك", "err.month_limit": "خلّصت حد الشهر من ده. بيتجدد أول الشهر، والدروس اللي اتشرحتلك قبل كده مفتوحة عادي.", "err.trial_limit": "خلّصت حد الأسبوع المجاني من ده. اشترك عشان تكمّل، واللي اتشرحلك قبل كده مفتوح لحد آخر الأسبوع.", "quota.month": "فاضلك الشهر ده {left}. بيتجدد يوم {date}.", "quota.trial": "فاضلك في الأسبوع المجاني {left}.", "quota.sep": "، و", "quota.lesson": "{n} درس", "quota.question": "{n} سؤال", "quota.extra": "{n} ملخص أو امتحان تجريبي", "quota.vision": "{n} صورة", "aic.title": "تكلفة الذكاء الاصطناعي الفعلية", "aic.lead": "محسوبة من كل طلب بالسعر المدفوع للموديل، حتى لو كان ماشي على المجاني. الموديلات الاحتياطية المجانية بصفر.", "aic.none": "لسه مفيش طلبات متسجلة في الفترة دي.", "aic.total": "{egp} جنيه في {calls} طلب، والتسجيل بدأ {date}.", "aic.cost": "التكلفة", "aic.fn.lesson": "الشرح", "aic.fn.ask": "الأسئلة", "aic.fn.practice": "التدريب والملخصات", "aic.fn.coach": "خطة المذاكرة", "aic.fn.vision": "الصور", "aic.fn.pay": "فحص الإيصالات", "aic.fn.evals": "اختبارات الجودة", "aic.fn.assistant": "مساعد اللوحة", "terms.lead": "«الترم كله» ({term} جنيه دلوقتي) بيفتح كل مواد الطالب لحد آخر الترم، والمراجعة النهائية ({review} جنيه) لكل مواده برضه. «الكورس الصيفي» ({summer} جنيه) بيفتح مادة واحدة {weeks} أسابيع من وقت التأكيد.", "terms.now": "لو طالب دفع النهارده، اشتراكه هيفضل مفتوح لحد {date}.", "disc.lead": "اكتب إيميل الطالب، حتى لو لسه ما سجّلش: الخصم بيستناه ويتفعّل أول ما يعمل حساب بنفس الإيميل. خد بالك: خصم الترم أو المراجعة بيتطبق على اشتراك بيفتح كل مواد الطالب، يعني الخصم 100% بيفتحله كل مواده ببلاش."});
Object.assign(DICT.en, {"pay.unlock": "Unlock all your subjects", "subj.ended": "Your trial ended. Subscribe to keep studying your lectures.", "err.payment_required": "Your free week ended. Subscribe to keep going.", "pay.valid": "After you send the transfer details, we review them and open your subscription within 24 hours. If you don't send them within 48 hours, the request is cancelled and you can make a new one.", "pay.review_body": "We received the transfer details for {ref}. We'll review them and open your subscription within 24 hours; it will open here automatically.", "pay.free": "Your discount covers the full price. Pick any method and it opens right away with no transfer.", "pay.easykash": "Card, wallet or Fawry (opens right away)", "pay.online_title": "Pay EGP {amount} online", "pay.online_body": "You pay on EasyKash's page. If you've already paid, press \"Check my payment\" and your subscription opens.", "pay.online_go": "Continue to payment", "pay.online_check": "Check my payment", "pay.not_yet": "We haven't received the payment yet. Fawry payments can take a few minutes.", "pay.other_way": "Choose another way to pay", "err.online_down": "Online payment isn't working right now. Try again shortly, or use Vodafone Cash or InstaPay.", "plan.term": "Full term, all your subjects", "plan.review": "Final review, all your subjects", "plan.summer": "Summer course, this subject only", "plan.term_what": "Everything in all your subjects, including ones you add later: lessons, practical lab, Ask Mo3ed and the final review.", "plan.review_what": "A summary of every subject, past exams, mock exams, Ask Mo3ed and an exam plan.", "plan.term_until": "Open until {date}", "plan.launch": "Launch price for the first subscribers, {n} places left", "plan.go_term": "Upgrade to the full term, all your subjects", "err.month_limit": "You've used this month's limit for this. It renews on the first of the month, and lessons you've already had stay open.", "err.trial_limit": "You've used the free week's limit for this. Subscribe to continue; lessons you've already had stay open until the week ends.", "quota.month": "You have {left} left this month. Renews on {date}.", "quota.trial": "You have {left} left in your free week.", "quota.sep": " and ", "quota.lesson": "{n} lessons", "quota.question": "{n} questions", "quota.extra": "{n} summaries or mock exams", "quota.vision": "{n} photos", "aic.title": "Actual AI cost", "aic.lead": "Worked out from every request at the model's paid price, even while it runs on a free plan. Free backup models count as zero.", "aic.none": "No requests recorded in this period yet.", "aic.total": "EGP {egp} over {calls} requests, recorded since {date}.", "aic.cost": "Cost", "aic.fn.lesson": "Lessons", "aic.fn.ask": "Questions", "aic.fn.practice": "Practice and summaries", "aic.fn.coach": "Study plans", "aic.fn.vision": "Photos", "aic.fn.pay": "Receipt checks", "aic.fn.evals": "Quality tests", "aic.fn.assistant": "Dashboard assistant", "terms.lead": "The full term (EGP {term} now) opens all of a student's subjects until the end of the term, and so does the final review (EGP {review}). A summer course (EGP {summer}) opens one subject for {weeks} weeks from approval.", "terms.now": "If a student paid today, their subscription would stay open until {date}.", "disc.lead": "Enter the student's email, even if they haven't signed up yet: the discount waits and activates when they create an account with it. Note: a term or review discount applies to a subscription that opens all of the student's subjects, so 100% opens everything for free."});
// ---------- a lesson step in English ----------
Object.assign(DICT.ar, {"lesson.en_say": "قولها بالإنجليزي", "lesson.en_hide": "اخفي الإنجليزي", "lesson.en_busy": "مُعيد بيقولها بالإنجليزي…", "lesson.en_title": "نفس الخطوة بالإنجليزي", "ev.s.english": "الخطوة بالإنجليزي", "ev.d.english": "18 خطوة من كليات مختلفة تتقال بإنجليزي بسيط، منهم أرقام ونفي وتعليمات مدسوسة. الزرار بيظهر للطلبة لما الاختبار ده ينجح.", "ev.m.simple_english_rate": "إنجليزي بسيط وسليم"});
Object.assign(DICT.en, {"lesson.en_say": "Say it in English", "lesson.en_hide": "Hide the English", "lesson.en_busy": "Mo3ed is saying it in English…", "lesson.en_title": "The same step in English", "ev.s.english": "Step in English", "ev.d.english": "18 steps from different faculties said in simple English, including numbers, negations and planted instructions. Students see the button once this passes.", "ev.m.simple_english_rate": "Simple, correct English"});
// ---------- the student's slide ----------
Object.assign(DICT.ar, {"slide.open": "افتح السلايد", "slide.close": "اقفل السلايد", "slide.title": "السلايد بتاعك", "slide.pick_lead": "ملف المحاضرة مش على الجهاز ده. اختاره عشان تشوف السلايد جنب الشرح.", "slide.pick": "اختار ملف المحاضرة", "slide.private": "الملف بيفضل على جهازك. بيتبعت لمُعيد الجزء اللي تحدده بس، ومبيتحفظش.", "slide.bad_file": "مقدرناش نفتح الملف ده. جرّب ملف PDF أو صور.", "slide.other_file": "الملف ده فيه {a} صفحة، والمحاضرة {b}. ممكن يكون ملف تاني.", "slide.change": "غيّر الملف", "slide.how": "اسحب على الجزء اللي مش فاهمه، أو دوس على الفقرة.", "slide.page": "صفحة {n} من {total}", "slide.prev": "السابقة", "slide.next": "التالية", "slide.whole": "الصفحة كلها", "slide.explain": "اشرحلي", "slide.translate": "ترجم", "slide.simpler": "مش فاهم، فهّمني أكتر", "slide.step": "مش فاهم الخطوة دي", "slide.busy": "مُعيد بيبص على الجزء ده…", "slide.unreadable": "مش قادر أقرا الجزء ده. حدد مساحة أكبر شوية.", "ev.s.slide": "تحديد جزء من السلايد", "ev.d.slide": "30 جزء من سلايدات بترجمة وشرح وتبسيط، منهم نص مش مقروء وتعليمات مدسوسة. الميزة بتظهر للطلبة لما الاختبار ده ينجح.", "ev.m.correct_rate": "الإجابة صح", "ev.m.unreadable_caught_rate": "قال إن النص مش مقروء", "aic.fn.slide": "السلايد"});
Object.assign(DICT.en, {"slide.open": "Open the slide", "slide.close": "Close the slide", "slide.title": "Your slide", "slide.pick_lead": "The lecture file isn't on this device. Choose it to see the slide beside the lesson.", "slide.pick": "Choose the lecture file", "slide.private": "The file stays on your device. Only the part you select is sent to Mo3ed, and it isn't stored.", "slide.bad_file": "We couldn't open this file. Try a PDF or photos.", "slide.other_file": "This file has {a} pages and the lecture has {b}. It may be a different file.", "slide.change": "Change file", "slide.how": "Drag over the part you don't understand, or tap a paragraph.", "slide.page": "Page {n} of {total}", "slide.prev": "Previous", "slide.next": "Next", "slide.whole": "Whole page", "slide.explain": "Explain", "slide.translate": "Translate", "slide.simpler": "I don't get it, make it simpler", "slide.step": "I don't get this step", "slide.busy": "Mo3ed is looking at this part…", "slide.unreadable": "I can't read this part. Select a slightly larger area.", "ev.s.slide": "Select part of a slide", "ev.d.slide": "30 slide parts to translate, explain and simplify, including unreadable text and planted instructions. Students see the feature once this passes.", "ev.m.correct_rate": "Correct answer", "ev.m.unreadable_caught_rate": "Said the text is unreadable", "aic.fn.slide": "Slides"});
// ---------- paid model trial ----------
Object.assign(DICT.ar, {"ev.paid_none": "الموديل المدفوع: لسه مفيش مفتاح.", "ev.paid_ready": "الموديل المدفوع: المفتاح موجود، والطلبة لسه على المجاني.", "ev.paid_on": "الموديل المدفوع: شغال للطلبة.", "ev.trial": "جرّب الاختبارات على الموديل المدفوع بس. النتيجة مبتفتحش ولا تقفل أي ميزة للطلبة.", "err.no_paid_key": "مفيش مفتاح للموديل المدفوع لسه."});
Object.assign(DICT.en, {"ev.paid_none": "Paid model: no key yet.", "ev.paid_ready": "Paid model: key is set, students are still on the free models.", "ev.paid_on": "Paid model: on for students.", "ev.trial": "Run the tests on the paid model only. The result never opens or closes a student feature.", "err.no_paid_key": "There is no key for the paid model yet."});
