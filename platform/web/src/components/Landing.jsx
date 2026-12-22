import { startGuest } from "../lib/guest.js";
import { getLang, useLang } from "../lib/i18n.js";
import { LangSwitch, Logo } from "./Brand.jsx";
import TryBoard from "./TryBoard.jsx";

const COPY = {
  ar: {
    signin: "دخول", h1: "ارفع محاضرتك، ومُعيد يشرحهالك بالمصري",
    sub: "شرح خطوة بخطوة من ملفك إنت، بأمثلة، والكود سطر سطر. وبعدها يمتحنك ويقولك تركّز على إيه.",
    start: "ابدأ أسبوع مجاني", guest: "جرّب من غير حساب",
    flowH: "الدرس بيمشي إزاي", flow: [
      ["سؤال تخمين", "سؤال سريع يشغّل دماغك قبل الشرح. مش لازم تجاوب."],
      ["الشرح", "على السبورة وبالصوت، ومع كل فكرة مثال، ورقم الصفحة اللي جاية منها."],
      ["سؤال فهم", "لو غلطت، هتعرف غلطت ليه."],
      ["الملخص", "أهم النقط اللي تراجعها ليلة الامتحان."]],
    lvlH: "بيعرف نقط ضعفك من إجاباتك", lvlP: "كل إجابة في درس أو مراجعة بتتحسب. مُعيد بيرتّبلك أجزاء المادة من الأضعف للأقوى، وبدوسة واحدة تذاكر الجزء اللي محتاجه.",
    lvl: [["Balanced parentheses", 40, "weak", "ضعيف"], ["Stack بالـ array", 67, "ok", "كويس"], ["عمليات الـ stack", 100, "strong", "ممتاز"]],
    planH: "بيقسّملك المادة على الأيام اللي فاضلة", planP: "اكتب ميعاد الامتحان واللي الدكتور قال عليه، وهتاخد خطة يوم بيوم تبدأ بنقط ضعفك وتخلص بامتحان تجريبي.",
    plan: [["النهارده", "ركّز على balanced parentheses", "30 دقيقة"], ["بكره", "ذاكر الـ queue وحل أسئلة عليه", "45 دقيقة"], ["قبل الامتحان بيوم", "امتحان تجريبي شامل", "45 دقيقة"]],
    sample: "مثال",
    labH: "بيصحّح الكود بتاعك سطر سطر", labP: "أسئلة تتبّع وتمارين كود زي الامتحان. اكتب حلك، ومُعيد يشاورلك على السطر اللي فيه الغلطة، ويديك تلميح قبل ما يوريك الحل. والمواد الحسابية ليها مسائل بأرقام جديدة.",
    labNote: "السطر ده بيشيل من stack فاضي. اتأكد إنه مش فاضي الأول.",
    priceH: "الأسعار", priceP: "أول أسبوع مجاني وكل حاجة فيه مفتوحة. بعدها بتدفع على المادة اللي محتاجها بس.",
    prices: [["مادة للترم كله", "600 جنيه"], ["3 مواد", "1500 جنيه"], ["المراجعة النهائية لمادة", "350 جنيه"]],
    payNote: "الدفع بفودافون كاش أو إنستا باي.",
    faqH: "أسئلة بتتسأل كتير", faq: [
      ["مُعيد بيجيب الشرح منين؟", "من المحاضرة اللي رفعتها. كل خطوة مكتوب تحتها رقم الصفحة، فتقدر ترجعلها وتتأكد."],
      ["ممكن يغلط؟", "أيوه، ده ذكاء اصطناعي وممكن يغلط. راجع على المحاضرة، ولو لقيت غلطة دوس «الشرح ده غلط؟» تحت الدرس."],
      ["ينفع لأي مادة؟", "ينفع للبرمجة والمواد الحسابية والنظرية. مواد البرمجة ليها تمارين كود، والحسابية ليها مسائل."],
      ["المحاضرة مصوّرة، ينفع؟", "ينفع. ارفع PDF، أو صوّر الورق بالموبايل."],
      ["الصوت بيشتغل على كل الأجهزة؟", "الصوت بيعتمد على المتصفح. Microsoft Edge فيه أصوات مصرية جاهزة. ولو جهازك مفيهوش صوت عربي، الشرح كله مكتوب على السبورة."]],
    endH: "عندك امتحان قريب؟ ابدأ بأول محاضرة", terms: "الشروط والأحكام", privacy: "سياسة الخصوصية", contact: "تواصل معانا",
  },
  en: {
    signin: "Sign in", h1: "Upload your lecture and Mo3ed teaches it to you",
    sub: "Step-by-step teaching in Egyptian Arabic from your own file, with examples and code explained line by line. Then it quizzes you and shows what to focus on.",
    start: "Start your free week", guest: "Try without an account",
    flowH: "How a lesson runs", flow: [
      ["Guess", "A quick question to wake your brain up. You can skip it."],
      ["Explanation", "On the board and read aloud, with an example for each idea and the page it came from."],
      ["Check", "Get it wrong and you'll see why."],
      ["Summary", "The points to revise the night before the exam."]],
    lvlH: "It finds your weak spots from your answers", lvlP: "Every answer in a lesson or review counts. Mo3ed ranks the parts of your subject from weakest to strongest, and one tap opens the part you need.",
    lvl: [["Balanced parentheses", 40, "weak", "Weak"], ["Stack with an array", 67, "ok", "Good"], ["Stack operations", 100, "strong", "Strong"]],
    planH: "It splits the subject over the days you have left", planP: "Enter the exam date and what your professor stressed. You get a day-by-day plan that starts with your weak spots and ends with a mock exam.",
    plan: [["Today", "Focus on balanced parentheses", "30 min"], ["Tomorrow", "Study queues and practise", "45 min"], ["Day before", "Full mock exam", "45 min"]],
    sample: "Example",
    labH: "It marks your code line by line", labP: "Trace questions and coding exercises like the exam. Write your answer and Mo3ed points at the line with the mistake, with a hint before the solution. Maths-style subjects get problems with new numbers.",
    labNote: "This line pops from an empty stack. Check it isn't empty first.",
    priceH: "Prices", priceP: "The first week is free with everything open. After that you pay only for the subjects you need.",
    prices: [["One subject, full term", "EGP 600"], ["3 subjects", "EGP 1500"], ["Final review, one subject", "EGP 350"]],
    payNote: "Pay with Vodafone Cash or InstaPay.",
    faqH: "Common questions", faq: [
      ["Where do the explanations come from?", "From the lecture you uploaded. Every step shows its page number, so you can go back and check."],
      ["Can it be wrong?", "Yes, it's AI and it can make mistakes. Check against your lecture, and report anything wrong from under the lesson."],
      ["Does it work for any subject?", "It works for programming, maths-style and theory subjects. Programming gets coding exercises, maths-style gets problems."],
      ["My lecture is on paper. Does that work?", "Yes. Upload a PDF or photograph the pages with your phone."],
      ["Does the voice work on every device?", "The voice depends on your browser. Microsoft Edge includes Egyptian voices. If your device has no Arabic voice, the full explanation is written on the board."]],
    endH: "Exam coming up? Start with your first lecture", terms: "Terms", privacy: "Privacy", contact: "Contact us",
  },
};

/** Public home page for visitors who are not signed in. */
export default function Landing() {
  useLang();
  const c = COPY[getLang()] ?? COPY.ar;
  const cta = (
    <div className="land-cta">
      <a className="land-btn" href="#/signup">{c.start}</a>
      <button type="button" className="land-btn quiet" onClick={startGuest}>{c.guest}</button>
    </div>
  );
  return (
    <div className="land">
      <header className="land-top">
        <Logo small />
        <span className="spacer" />
        <LangSwitch />
        <a className="land-signin" href="#/login">{c.signin}</a>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="land-hero">
          <div><h1>{c.h1}</h1><p className="land-sub">{c.sub}</p>{cta}</div>
          <TryBoard />
        </section>

        <section className="land-flow" aria-labelledby="flow-h">
          <h2 id="flow-h">{c.flowH}</h2>
          <ol>{c.flow.map(([h, p]) => <li key={h}><h3>{h}</h3><p>{p}</p></li>)}</ol>
        </section>

        <section className="land-row">
          <div><h2>{c.lvlH}</h2><p>{c.lvlP}</p></div>
          <figure className="land-sample"><figcaption>{c.sample}</figcaption>
            <ul className="mastery-list">{c.lvl.map(([name, n, lv, tag]) => (
              <li key={name} className={`mastery-row m-${lv}`}><span dir="auto">{name}</span><span className="m-tag">{tag} {n}%</span>
                <span className="bar" aria-hidden="true"><span style={{ width: `${n}%` }} /></span></li>))}</ul>
          </figure>
        </section>

        <section className="land-row flip">
          <div><h2>{c.labH}</h2><p>{c.labP}</p></div>
          <figure className="land-sample dark"><figcaption>{c.sample}</figcaption>
            <pre dir="ltr"><code>{"bool isBalanced(string s) {\n  stack<char> st;\n  for (char c : s) {\n    if (c == '(') st.push(c);\n"}<mark>{"    else st.pop();"}</mark>{"\n  }\n  return st.empty();\n}"}</code></pre>
            <p className="land-pen">{c.labNote}</p>
          </figure>
        </section>

        <section className="land-row">
          <div><h2>{c.planH}</h2><p>{c.planP}</p></div>
          <figure className="land-sample"><figcaption>{c.sample}</figcaption>
            <ol className="land-plan">{c.plan.map(([d, task, m]) => <li key={d}><b>{d}</b><span>{task}</span><small>{m}</small></li>)}</ol>
          </figure>
        </section>

        <section className="land-price" aria-labelledby="price-h">
          <div><h2 id="price-h">{c.priceH}</h2><p>{c.priceP}</p><p className="muted">{c.payNote}</p></div>
          <dl>{c.prices.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>

        <section className="land-faq" aria-labelledby="faq-h">
          <h2 id="faq-h">{c.faqH}</h2>
          {c.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>

        <section className="land-end"><h2>{c.endH}</h2>{cta}</section>
      </main>
      <footer className="auth-footer">
        <a href="#/terms">{c.terms}</a><a href="#/privacy">{c.privacy}</a><a href="mailto:heshamashrf28@gmail.com">{c.contact}</a>
      </footer>
    </div>
  );
}
