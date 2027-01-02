import { getLang, t, useLang } from "../lib/i18n.js";
import { LangSwitch, Logo } from "./Brand.jsx";

const UPDATED = "2026-12-29";
const CONTACT = "heshamashrf28@gmail.com";

/* Plain-language policies. Not legal advice: review with a lawyer before signing university contracts. */
const DOCS = {
  privacy: {
    ar: {
      title: "سياسة الخصوصية",
      sections: [
        ["إحنا مين", "مُعيد (Mo3ed) منصة تعليمية بتشرح للطالب محاضرات كليته بالذكاء الاصطناعي. المنصة بتديرها ABP.AI في مصر."],
        ["بنجمع إيه", "الإيميل والاسم ورقم الواتساب والجامعة والكلية والسنة الدراسية. النص المستخرج من المحاضرات اللي بترفعها (ملف الـ PDF نفسه بيتقري على جهازك ومش بيترفع). أسئلتك وإجاباتك وتقدمك في الدروس، ومنها ذاكرة غلطاتك: السؤال اللي غلطت فيه، واختيارك، والإجابة الصح. بيانات الدفع اللي بتكتبها (الرقم اللي حوّلت منه ورقم العملية وصورة الإيصال). معرّف عشوائي للجهاز وعنوان الـ IP عشان قواعد الأجهزة ومنع التلاعب. ومعرّف عشوائي تاني في المتصفح وآخر وقت فتحت فيه المنصة، عشان نعرف عدد الزوار ومين فاتح دلوقتي."],
        ["بنستخدمها في إيه", "عشان نشرحلك ونجاوب أسئلتك من محاضراتك، ونفكّرك بغلطاتك اللي لسه ما اتصلّحتش، ونأكد الدفع، ونطبّق قاعدة جهاز واحد في المرة، ونحسّن جودة الشرح، ونتواصل معاك على واتساب أو الإيميل بخصوص حسابك واشتراكك. مش بنبيع بياناتك لأي حد، ومش بنستخدمها في إعلانات."],
        ["الذكاء الاصطناعي", "النص اللي بتسأل عنه بيتبعت لمزوّد نموذج ذكاء اصطناعي عشان يطلع الشرح، وبيتبعت بس الجزء اللازم للسؤال، وممكن يتبعت معاه لحد 3 من غلطاتك في نفس المادة من غير اسمك أو إيميلك. الأساسي Anthropic أو Groq، ولو مشغول بنستخدم Cloudflare أو Google أو Requesty أو OpenRouter أو Mistral. بعض المزوّدين الاحتياطيين ممكن يستخدموا النص لتحسين نماذجهم، فما ترفعش محاضرات فيها بيانات شخصية أو سرية. الشرح ممكن يغلط، فراجع دايماً على المحاضرة نفسها، والصفحة مكتوبة جنب كل جملة."],
        ["مين يشوف بياناتك", "إنت بس. فريق المنصة بيشوف طلبات الدفع وبيانات الحساب عشان يراجعها. لو اشتركت عن طريق كلية أو دكتور، الدكتور بيشوف إحصائيات استخدامك للمادة دي (زي عدد الدروس ونسبة الإجابات الصح)، ومش بيشوف أسئلتك الشخصية ولا غلطاتك بالاسم. وفريق المنصة بيشوف نسبة الغلطات اللي اتصلّحت لكل الطلبة مع بعض."],
        ["التخزين والأمان", "البيانات متخزنة عند Supabase بتشفير أثناء النقل، وكل طالب ميقدرش يوصل غير لبياناته. بنحتفظ بالبيانات طول ما حسابك شغال، ولما تطلب مسحه بنمسحها خلال 30 يوم، ما عدا سجلات الدفع اللي القانون بيطلب نحتفظ بيها. رسايل التذكير بتتبعت عن طريق Resend، وبيوصله إيميلك واسمك الأول بس، وتقدر توقفها من أي رسالة."],
        ["حقوقك", "من حقك تعرف إحنا محتفظين بإيه عنك، وتصححه، وتطلب مسحه، طبقاً لقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020. ذاكرة غلطاتك تقدر تشوفها وتمسحها بنفسك في أي وقت من صفحة «مُعيد فاكر عنك إيه» في قايمة حسابك. لأي حاجة تانية ابعتلنا على الإيميل اللي تحت."],
        ["السن", "المنصة لطلبة الجامعة. لو سنك أقل من 18 سنة، استخدمها بموافقة ولي أمرك."],
    ],
    },
    en: {
      title: "Privacy Policy",
      sections: [
        ["Who we are", "Mo3ed is a learning platform that uses AI to explain a student's own university lectures. It is operated by ABP.AI in Egypt."],
        ["What we collect", "Your email, name, WhatsApp number, university, faculty and study year. The text extracted from lectures you upload (the PDF itself is read on your device and is not uploaded). Your questions, answers and lesson progress, including a memory of your mistakes: the question you got wrong, what you picked and the right answer. The payment details you enter (sender number, transaction number, receipt image). A random device ID and your IP address, used for device rules and abuse prevention. A separate random browser ID and the last time you had the platform open, used to count visitors and see who is online."],
        ["How we use it", "To explain lectures and answer your questions from them, remind you of mistakes you have not fixed yet, confirm payments, enforce the one-device-at-a-time rule, improve explanation quality, and contact you on WhatsApp or email about your account and subscription. We never sell your data or use it for advertising."],
        ["AI", "The text needed for a question is sent to an AI model provider to generate the explanation. Up to 3 of your mistakes in the same subject may be sent with it, without your name or email. Anthropic or Groq is the main one; when it is busy we use Cloudflare, Google, Requesty, OpenRouter or Mistral. Some backup providers may use the text to improve their models, so do not upload lectures with personal or confidential data. Explanations can be wrong: always check the lecture itself; the page is shown next to every point."],
        ["Who sees your data", "Only you. Our team sees payment requests and account details to review them. If you joined through a faculty or professor, they see usage statistics for that course (such as lessons completed and correct-answer rate), not your private questions or your individual mistakes. Our team sees only the overall share of mistakes fixed across all students."],
        ["Storage & security", "Data is stored with Supabase, encrypted in transit, and each student can only access their own data. We keep it while your account is active and delete it within 30 days of a deletion request, except payment records we are legally required to keep. Reminder emails are sent through Resend, which receives only your email address and first name; you can stop them from any email."],
        ["Your rights", "You may access, correct or delete your data under Egypt's Personal Data Protection Law No. 151 of 2020. You can see and erase the memory of your mistakes yourself at any time, on the “What Mo3ed remembers” page in your account menu. For anything else, email us at the address below."],
        ["Age", "Mo3ed is for university students. If you are under 18, use it with a parent's or guardian's consent."],
      ],
    },
  },
  terms: {
    ar: {
      title: "الشروط والأحكام",
      sections: [
        ["الاستخدام", "المنصة للمذاكرة الشخصية. ارفع بس المحاضرات اللي من حقك تستخدمها (محاضرات مادتك اللي اتوزعت عليك)، ومتنشرش شرح المنصة على إنه شغل الدكتور."],
        ["الحساب", "حساب واحد لكل طالب. الحساب يشتغل على جهاز واحد في المرة، وبحد أقصى جهازين متسجلين. مشاركة الحساب ممنوعة، والمنصة من حقها توقف الحساب اللي بيتشارك."],
        ["الأسبوع المجاني", "كل حساب جديد ليه أسبوع مجاني من يوم التسجيل، بكل المميزات، ولحد 15 درس و40 سؤال. بعده لازم تشترك عشان تكمّل."],
        ["الاشتراك والدفع", "اشتراك الترم بيفتحلك كل موادك، واللي تضيفها بعدين، من يوم تأكيد الدفع لحد آخر الترم (عادةً 28 فبراير للترم الأول و15 يوليو للترم التاني). لو دفعت وفاضل على آخر الترم أقل من 30 يوم، اشتراكك بيتحسب على الترم اللي بعده. المراجعة النهائية لكل موادك لحد آخر الترم، والكورس الصيفي لمادة واحدة 5 أسابيع. اللي مشترك في مادة قبل كده اشتراكه ماشي زي ما هو. الاشتراك فيه حد استخدام: 150 درس و200 سؤال و150 ملخص أو امتحان تجريبي و150 صورة كل شهر، والضعف في شهور الامتحانات (يناير ويونيو). الحد بيتجدد أول كل شهر، والدروس اللي اتشرحتلك قبل كده بتفضل مفتوحة ومبتتحسبش تاني. الدفع بفودافون كاش أو إنستا باي وبيتفتح بعد ما نراجع التحويل، أو أونلاين على صفحة إيزي كاش (لو ظاهرة ليك) وبيتفتح لوحده. في الدفع الأونلاين بنبعت لإيزي كاش اسمك وإيميلك ورقمك، وبيانات الكارت بتاعتك مبتوصلناش. لو اشتركت عن طريق جامعتك، ممكن جزء من المبلغ يروح للجامعة حسب الاتفاق معاها."],
        ["الاسترجاع", "لو الدفع اتأكد والاشتراك ماتفتحش بسبب مشكلة عندنا، بنرجّعلك فلوسك كاملة. غير كده، تقدر تطلب استرجاع خلال 3 أيام من التأكيد لو مكنتش استخدمت أكتر من درسين بعد الاشتراك."],
        ["الذكاء الاصطناعي", "الشرح بيطلعه ذكاء اصطناعي ومن محاضراتك، وممكن يغلط. المنصة مساعد للمذاكرة ومش بديل عن الدكتور أو المحاضرة."],
        ["الإيقاف", "من حقنا نوقف أي حساب بيحاول يتلاعب بالمنصة أو بيستخدمها بشكل يضر غيره."],
        ["التعديل", "ممكن نعدّل الشروط دي، وهنبلغك على الإيميل أو جوه المنصة قبل أي تغيير مهم."],
      ],
    },
    en: {
      title: "Terms of Use",
      sections: [
        ["Use", "Mo3ed is for personal study. Only upload lectures you are entitled to use (materials of your own courses), and do not present Mo3ed's explanations as your professor's work."],
        ["Account", "One account per student. An account works on one device at a time, with at most two registered devices. Account sharing is not allowed and shared accounts may be suspended."],
        ["Free week", "Every new account gets a free week from signup, with every feature and up to 15 lessons and 40 questions. After that, subscribe to continue."],
        ["Subscription & payment", "A term subscription opens all your subjects, including ones you add later, from payment confirmation until the end of the term (normally 28 February for the first term and 15 July for the second). If you pay with less than 30 days left in the term, your subscription counts for the next term. The final review covers all your subjects until the end of the term, and a summer course opens one subject for 5 weeks. Existing single-subject subscriptions continue unchanged. Subscriptions have a usage limit: 150 lessons, 200 questions, 150 summaries or mock exams and 150 photos a month, doubled in exam months (January and June). It renews on the first of each month, and lessons already explained to you stay open and are not counted again. Pay with Vodafone Cash or InstaPay, which opens after we review the transfer, or online on EasyKash's page (when shown to you), which opens by itself. For online payment we send EasyKash your name, email and phone number; your card details never reach us. If you subscribe through your university, part of the fee may go to the university under our agreement with it."],
        ["Refunds", "If a confirmed payment does not open your subscription because of a problem on our side, we refund in full. Otherwise you may request a refund within 3 days of confirmation if you used no more than two lessons after subscribing."],
        ["AI", "Explanations are generated by AI from your lectures and can be wrong. Mo3ed is a study aid, not a replacement for your professor or the lecture."],
        ["Suspension", "We may suspend accounts that try to abuse the platform or use it in ways that harm others."],
        ["Changes", "We may update these terms and will notify you by email or in the app before any significant change."],
      ],
    },
  },
};

export default function Legal({ page, onBack }) {
  useLang();
  const doc = DOCS[page][getLang()];
  return (
    <div className="legal-page">
      <header className="auth-top">
        <a href="#" className="logo-link" aria-label="Mo3ed" onClick={(e) => { e.preventDefault(); onBack(); }}><Logo /></a>
        <LangSwitch />
      </header>
      <main className="legal card" id="main" tabIndex={-1}>
        <button className="link" onClick={onBack}>‹ {t("legal.back")}</button>
        <h1 className="h-underline">{doc.title}</h1>
        <p className="muted">{t("legal.updated", { date: UPDATED })}</p>
        {doc.sections.map(([h, p]) => (
          <section key={h}><h2>{h}</h2><p>{p}</p></section>
        ))}
        <section>
          <h2>{t("legal.contact")}</h2>
          <p><a href={`mailto:${CONTACT}`} dir="ltr">{CONTACT}</a></p>
        </section>
      </main>
    </div>
  );
}
