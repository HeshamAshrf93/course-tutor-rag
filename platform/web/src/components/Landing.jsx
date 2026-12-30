import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { startGuest } from "../lib/guest.js";
import { getLang, useLang } from "../lib/i18n.js";
import { LangSwitch, Logo } from "./Brand.jsx";
import TryBoard from "./TryBoard.jsx";

const COPY = {
  ar: {
    signin: "دخول", h1: "ارفع محاضرتك، ومُعيد يشرحهالك بالمصري",
    sub: "حتى لو محاضرتك كلها إنجليزي: كل فكرة بمثال، وكل كلمة صعبة معناها جنبها، والكود سطر سطر.",
    nav: [["flow", "الدرس"], ["after", "بعد الشرح"], ["price", "الأسعار"], ["faq", "الأسئلة"]], navLabel: "أقسام الصفحة",
    stats: { visitors: "زاروا مُعيد لحد دلوقتي", students: "طالب سجّل", lessons: "درس اتشرح" }, statsLabel: "مُعيد بالأرقام",
    langH: "محاضرتك بالإنجليزي، والشرح بلغتك", langP: "بنوريك الجملة زي ما الدكتور كاتبها، وتحتها معناها. فتفهم بالمصري، وتبقى عارف تكتبها بالإنجليزي في الامتحان.",
    slide: "من محاضرتك، صفحة 3", board: "على سبورة مُعيد", mean: "الـ stack طريقة نرص بيها البيانات، والإضافة والشيل من ناحية واحدة بس: من فوق.",
    words: [["linear", "ورا بعض في صف"], ["insertion", "إننا نضيف"], ["deletion", "إننا نشيل"]],
    afterH: "وبعد الشرح؟ يذاكر معاك لحد الامتحان", afterTab: ["نقط ضعفك", "تصحيح الكود", "خطة الامتحان"],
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
    priceH: "الأسعار", priceP: "أول أسبوع مجاني: 15 درس و40 سؤال، وكل المميزات مفتوحة. بعده اشتراك واحد بيفتح كل موادك لآخر الترم.",
    prices: [["الترم كله، كل موادك", 600], ["المراجعة النهائية، كل موادك", 150], ["كورس صيفي، مادة واحدة", 350]], money: (n) => `${n} جنيه`,
    launch: (n) => `سعر البداية، فاضل ${n} مكان`,
    payNote: "الدفع بفودافون كاش أو إنستا باي. الاشتراك فيه 150 درس و200 سؤال كل شهر، والضعف في شهور الامتحانات.",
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
    sub: "Even when the whole lecture is in English: every idea gets an example, every hard word gets its meaning in Egyptian Arabic, and code is explained line by line.",
    nav: [["flow", "The lesson"], ["after", "After it"], ["price", "Prices"], ["faq", "Questions"]], navLabel: "Page sections",
    stats: { visitors: "people have visited Mo3ed", students: "students signed up", lessons: "lessons explained" }, statsLabel: "Mo3ed in numbers",
    langH: "Your lecture in English, explained in your language", langP: "You see the sentence as your professor wrote it, with its meaning underneath. You understand it in Egyptian Arabic and can still write it in English in the exam.",
    slide: "From your lecture, page 3", board: "On Mo3ed's board", mean: "الـ stack طريقة نرص بيها البيانات، والإضافة والشيل من ناحية واحدة بس: من فوق.",
    words: [["linear", "ورا بعض في صف"], ["insertion", "إننا نضيف"], ["deletion", "إننا نشيل"]],
    afterH: "After the lesson, it studies with you until the exam", afterTab: ["Weak spots", "Code marking", "Exam plan"],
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
    priceH: "Prices", priceP: "The first week is free: 15 lessons and 40 questions, with every feature open. After that, one subscription opens all your subjects until the end of the term.",
    prices: [["Full term, all your subjects", 600], ["Final review, all your subjects", 150], ["Summer course, one subject", 350]], money: (n) => `EGP ${n}`,
    launch: (n) => `Launch price, ${n} places left`,
    payNote: "Pay with Vodafone Cash or InstaPay. A subscription includes 150 lessons and 200 questions a month, doubled in exam months.",
    faqH: "Common questions", faq: [
      ["Where do the explanations come from?", "From the lecture you uploaded. Every step shows its page number, so you can go back and check."],
      ["Can it be wrong?", "Yes, it's AI and it can make mistakes. Check against your lecture, and report anything wrong from under the lesson."],
      ["Does it work for any subject?", "It works for programming, maths-style and theory subjects. Programming gets coding exercises, maths-style gets problems."],
      ["My lecture is on paper. Does that work?", "Yes. Upload a PDF or photograph the pages with your phone."],
      ["Does the voice work on every device?", "The voice depends on your browser. Microsoft Edge includes Egyptian voices. If your device has no Arabic voice, the full explanation is written on the board."]],
    endH: "Exam coming up? Start with your first lecture", terms: "Terms", privacy: "Privacy", contact: "Contact us",
  },
};

const jump = (id) => {
  const el = document.getElementById(`land-${id}`);
  el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  el?.focus({ preventScroll: true });
};

/** "100+": rounded down, so what we say is always true (104 → 100+, 25 → 25+, 1,234 → 1,200+). */
export const atLeast = (v) => {
  const n = Number(v) || 0, step = n < 100 ? 5 : n < 1000 ? 10 : 100;
  return n < 5 ? String(n) : `${(Math.floor(n / step) * step).toLocaleString("en-US")}+`;
};

/** The launch price shows only while the server still has places at that price. */
function Prices({ c }) {
  const [o, setO] = useState(null);
  useEffect(() => { let on = true; api.launchOffer().catch(() => null).then((x) => on && setO(x)); return () => { on = false; }; }, []);
  return <dl className="land-prices">{c.prices.map(([k, v], i) => {
    const deal = i === 0 && o?.left > 0 && o.price < v;
    return <div key={k}><dt>{k}</dt><dd>{deal && <><s>{c.money(v)}</s> </>}{c.money(deal ? o.price : v)}{deal && <small>{c.launch(o.left)}</small>}</dd></div>;
  })}</dl>;
}

/** Real totals from the database. The row keeps its place while loading, and goes away if they can't be read. */
function Stats({ c }) {
  const [d, setD] = useState(undefined);
  useEffect(() => { let on = true; api.publicStats().catch(() => null).then((x) => on && setD(x)); return () => { on = false; }; }, []);
  if (d === null) return null;
  return (
    <dl className="land-stats" aria-label={c.statsLabel} aria-busy={!d}>
      {["visitors", "students", "lessons"].map((k) => <div key={k}><dt>{c.stats[k]}</dt><dd>{d ? <bdi dir="ltr">{atLeast(d[k])}</bdi> : "\u00a0"}</dd></div>)}
    </dl>
  );
}

/** What happens after a lesson: one tool at a time, each with a sample of the real screen. */
function After({ c }) {
  const [at, setAt] = useState(0);
  const tools = [
    [c.lvlH, c.lvlP, <figure key="l" className="land-sample"><figcaption>{c.sample}</figcaption>
      <ul className="mastery-list">{c.lvl.map(([name, n, lv, tag]) => (
        <li key={name} className={`mastery-row m-${lv}`}><span dir="auto">{name}</span><span className="m-tag">{tag} {n}%</span>
          <span className="bar" aria-hidden="true"><span style={{ width: `${n}%` }} /></span></li>))}</ul>
    </figure>],
    [c.labH, c.labP, <figure key="c" className="land-sample dark"><figcaption>{c.sample}</figcaption>
      <pre dir="ltr"><code>{"bool isBalanced(string s) {\n  stack<char> st;\n  for (char c : s) {\n    if (c == '(') st.push(c);\n"}<mark>{"    else st.pop();"}</mark>{"\n  }\n  return st.empty();\n}"}</code></pre>
      <p className="land-pen">{c.labNote}</p>
    </figure>],
    [c.planH, c.planP, <figure key="p" className="land-sample"><figcaption>{c.sample}</figcaption>
      <ol className="land-plan">{c.plan.map(([d, task, m]) => <li key={d}><b>{d}</b><span>{task}</span><small>{m}</small></li>)}</ol>
    </figure>],
  ];
  const keys = (e) => {
    const step = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const rtl = getLang() === "ar" || e.key === "ArrowDown" || e.key === "ArrowUp" ? 1 : -1;
    const next = (at + step * rtl + tools.length) % tools.length;
    setAt(next);
    document.getElementById(`after-t${next}`)?.focus();
  };
  return (
    <section className="land-sec land-after" id="land-after" tabIndex={-1} aria-labelledby="after-h">
      <h2 id="after-h">{c.afterH}</h2>
      <div className="land-tabs" role="tablist" aria-labelledby="after-h" onKeyDown={keys}>
        {c.afterTab.map((x, i) => <button key={x} type="button" role="tab" id={`after-t${i}`} aria-selected={at === i} aria-controls="after-p" tabIndex={at === i ? 0 : -1} onClick={() => setAt(i)}>{x}</button>)}
      </div>
      <div className="land-tool" role="tabpanel" id="after-p" aria-labelledby={`after-t${at}`}>
        <div><h3>{tools[at][0]}</h3><p>{tools[at][1]}</p></div>
        {tools[at][2]}
      </div>
    </section>
  );
}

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
        <div className="land-bar">
          <Logo small />
          <nav className="land-nav" aria-label={c.navLabel}>{c.nav.map(([id, x]) => <button key={id} type="button" onClick={() => jump(id)}>{x}</button>)}</nav>
          <span className="spacer" />
          <LangSwitch />
          <a className="land-signin" href="#/login">{c.signin}</a>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="land-hero">
          <div><h1>{c.h1}</h1><p className="land-sub">{c.sub}</p>{cta}</div>
          <TryBoard />
        </section>
        <Stats c={c} />

        <section className="land-sec land-lang" aria-labelledby="lang-h">
          <div className="land-head"><h2 id="lang-h">{c.langH}</h2><p>{c.langP}</p></div>
          <div className="land-pair">
            <figure className="land-slide"><figcaption>{c.slide}</figcaption>
              <blockquote dir="ltr" lang="en">A stack is a <u>linear</u> data structure where <u>insertion</u> and <u>deletion</u> happen at one end, called the top.</blockquote>
            </figure>
            <figure className="land-board"><figcaption>{c.board}</figcaption>
              <p dir="rtl" lang="ar">{c.mean}</p>
              <dl dir="rtl">{c.words.map(([en, ar]) => <div key={en}><dt dir="ltr" lang="en">{en}</dt><dd lang="ar">{ar}</dd></div>)}</dl>
            </figure>
          </div>
        </section>

        <section className="land-flow" id="land-flow" tabIndex={-1} aria-labelledby="flow-h">
          <h2 id="flow-h">{c.flowH}</h2>
          <ol>{c.flow.map(([h, p]) => <li key={h}><h3>{h}</h3><p>{p}</p></li>)}</ol>
        </section>

        <After c={c} />

        <section className="land-sec" id="land-price" tabIndex={-1} aria-labelledby="price-h">
          <div className="land-head"><h2 id="price-h">{c.priceH}</h2><p>{c.priceP}</p></div>
          <Prices c={c} />
          <p className="muted">{c.payNote}</p>
        </section>

        <section className="land-sec land-faq" id="land-faq" tabIndex={-1} aria-labelledby="faq-h">
          <h2 id="faq-h">{c.faqH}</h2>
          <div>{c.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <section className="land-end"><h2>{c.endH}</h2>{cta}</section>
      </main>
      <footer className="auth-footer">
        <a href="#/terms">{c.terms}</a><a href="#/privacy">{c.privacy}</a><a href="mailto:heshamashrf28@gmail.com">{c.contact}</a>
      </footer>
    </div>
  );
}
