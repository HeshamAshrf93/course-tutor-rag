# -*- coding: utf-8 -*-
"""
50 جملة لاستنساخ صوت هشام لمنصة Mo3ed (25 مصري + 25 English).

متختارة عشان:
- تغطي الحروف والأصوات المصرية: ق بتتنطق همزة (قرّبت، ورقة)، ج جيم مصري (جماعة، جدول)،
  ث بتتنطق ت أو س (تلات، تلاتين)، ظ ض ذ، والحروف المفخمة.
- تغطي النبرات: شرح، سؤال، تشجيع، تصحيح غلط بلطف، تعجب، هدوء، وختام.
- فيها كلمات إنجليزي جوّه الكلام المصري (Algorithm، for loop، input) زي ما المعيد بيتكلم فعلاً.
- فيها أرقام وصفحات، لأن معيد بيقول "الكلام ده في صفحة كذا" كتير.
- طولها من 3 لـ 10 ثواني تقريباً، وده أنسب طول لموديلات الاستنساخ.

نصايح التسجيل: أوضة هادية، المايك على بُعد شبر، اقرا كأنك بتشرح لطالب قدامك مش بتقرا من ورقة.
"""

AR = [
    "أهلاً بيك يا بطل، أنا مُعيد، وهشرحلك المحاضرة دي خطوة بخطوة لحد ما تفهمها كويس.",
    "بص يا سيدي، الفكرة كلها في جملة واحدة: البيانات بتدخل، تتعالج، وتطلع معلومة.",
    "إيه رأيك نجرّب سؤال صغير قبل ما نكمّل؟ متقلقش، ده مش امتحان.",
    "برافو عليك! إجابة صح مية في المية، كده إنت فاهم الجزء ده تمام.",
    "لأ، مش بالظبط… بس إنت قرّبت جداً. تعالى نبص على الصفحة تاني سوا.",
    "خلّي بالك، النقطة دي بتيجي في الامتحان كتير، فاكتبها عندك في ورقة.",
    "الكلام ده موجود في صفحة سبعتاشر، في الفقرة التانية من فوق.",
    "لو حاسس إن الموضوع تقيل شوية، عادي جداً، كلنا مرّينا بكده.",
    "يعني إيه Algorithm؟ ببساطة، هي خطوات مترتبة بنمشي عليها عشان نحل مشكلة.",
    "الـ Database دي زي الدولاب بالظبط، كل حاجة ليها رف ومكان معروف.",
    "هنكتب for loop بتلف على العناصر واحد واحد، وتطبع كل واحد فيهم.",
    "قولّي بقى، لو الـ input طلع فاضي، البرنامج هيعمل إيه؟",
    "الجدول ده فيه تلات أعمدة: الاسم، والسن، والقسم.",
    "الحمد لله، خلّصنا أول جزء. خد نفس، واشرب مية، ونكمّل.",
    "إنت عارف؟ أنا كمان كنت بتلخبط في الحتة دي زمان.",
    "ركّز معايا هنا: الرقم ده اتنين وتلاتين، مش تلاتة وعشرين.",
    "يا جماعة، الثقة في النفس نص النجاح، والمذاكرة هي النص التاني.",
    "طب ولو عكسنا الترتيب؟ هتلاقي النتيجة اتغيرت خالص!",
    "مش لازم تحفظ، المهم تفهم، والحفظ هييجي لوحده.",
    "الامتحان قرّب، فيلا بينا نراجع أهم خمس نقط في المادة.",
    "اسألني أي سؤال في المحاضرة، وأنا هجاوبك من الماتريال نفسها.",
    "للأسف السؤال ده مش موجود في الماتريال اللي رفعتها، جرّب تسأل بطريقة تانية.",
    "ياه! ده إنت جبت الدرجة النهائية، أنا فخور بيك بجد.",
    "الصبح بدري الدماغ بتبقى صافية، فده أحسن وقت للمذاكرة.",
    "يلا بينا، ربنا يوفقك، وأشوفك في المحاضرة الجاية إن شاء الله.",
]

EN = [
    "Hi, I'm Mo3ed, your AI tutor. Let's go through this lecture together, step by step.",
    "First, let's sum up the main idea in one simple sentence.",
    "Great job! That's exactly right.",
    "Not quite, but you're very close. Let's look at page twelve again.",
    "Can you guess what happens if we change this value?",
    "An algorithm is a clear set of steps that solves a specific problem.",
    "This function takes two inputs and returns a single output.",
    "Think of a database as a well-organized library of information.",
    "This loop runs five times, and then it stops automatically.",
    "Pay attention here: this point shows up in exams a lot.",
    "Let's quickly review the three key concepts from today.",
    "Don't worry if it feels hard at first. That's completely normal.",
    "Machine learning finds patterns in data without writing every rule by hand.",
    "The quick brown fox jumps over the lazy dog by the river.",
    "Check the equation: x squared plus four equals twenty.",
    "Variables, conditions, and arrays are the building blocks of every program.",
    "Which answer do you think is correct: A, B, or C?",
    "Wow, you got a perfect score! I'm really proud of you.",
    "Sorry, I couldn't find that in your material. Try asking another way.",
    "Network security protects our systems from unauthorized access.",
    "Thursday's quiz will cover chapters three and four.",
    "Take a short break, drink some water, and then we'll continue.",
    "Understanding beats memorizing, every single time.",
    "Success is about growth, not perfection.",
    "That's it for today. Good luck, and see you in the next lecture!",
]

PROJECT = "Mo3ed-استنساخ-الصوت"


def items():
    out = [{"file": f"ar/ar_{i:02d}.mp3", "text": t, "note": "مصري — اقراها بطريقتك الطبيعية"} for i, t in enumerate(AR, 1)]
    out += [{"file": f"en/en_{i:02d}.mp3", "text": t, "note": "English — read naturally, like explaining to a student"} for i, t in enumerate(EN, 1)]
    return out


assert len(AR) == 25 and len(EN) == 25
