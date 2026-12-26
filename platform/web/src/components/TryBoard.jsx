import { useState } from "react";
import { getLang, useLang } from "../lib/i18n.js";

/** The landing page's live board: visitors push and pop a real stack and Mo3ed explains each move,
 *  with the code line that just ran lit up. Everything is pre-written; no AI call and no account. */
const CAP = 4, NUMS = [3, 7, 5, 9, 2, 8];
const CODE = [
  ["push", "void push(int x) {"], ["full", "  if (top == 3) return overflow();"], ["put", "  arr[++top] = x;"], ["", "}"],
  ["pop", "int pop() {"], ["empty", "  if (top == -1) return underflow();"], ["take", "  return arr[top--];"], ["", "}"],
];
const SAY = {
  ar: {
    title: "الـ Stack", what: "نوع من الـ data structures، يعني طريقة نرص بيها البيانات فوق بعض، زي رصة أطباق.", rule: "دي القاعدة اللي بنستخدمها في الـ Stack: آخر واحد يدخل، أول واحد يخرج.",
    start: "ده stack فاضي. دوس push وشوف إيه اللي هيحصل.",
    push: (x, below) => below === undefined ? `حطينا ${x}. هو لوحده، يبقى هو الـ top.` : `حطينا ${x} فوق ${below}. الـ top بقى ${x}، لأن آخر حاجة تدخل بتبقى فوق.`,
    pop: (x, now) => now === undefined ? `شلنا ${x}، والـ stack فضي تاني.` : `شلنا ${x} لأنه آخر واحد دخل. دلوقتي ${now} هو اللي فوق.`,
    full: "الـ stack مليان: 4 خانات من 4. ده اسمه overflow، وسؤال مشهور في الامتحان.",
    empty: "مفيش حاجة نشيلها. ده اسمه underflow.",
    pushBtn: (x) => `push(${x})`, reset: "من الأول", label: "جرّب بنفسك: stack شغّال", state: "محتوى الـ stack",
  },
  en: {
    title: "Stack", what: "A data structure: a way to pile data up, like a stack of plates.", rule: "The rule a stack uses: last in, first out.",
    start: "This stack is empty. Press push and see what happens.",
    push: (x, below) => below === undefined ? `We added ${x}. It's alone, so it's the top.` : `We put ${x} on ${below}. ${x} is now the top: the last one in sits on top.`,
    pop: (x, now) => now === undefined ? `We removed ${x}, and the stack is empty again.` : `We removed ${x} because it went in last. ${now} is on top now.`,
    full: "The stack is full: 4 of 4 slots. That's an overflow, a classic exam question.",
    empty: "There's nothing to remove. That's an underflow.",
    pushBtn: (x) => `push(${x})`, reset: "Start over", label: "Try it: a working stack", state: "Stack contents",
  },
};

export default function TryBoard() {
  useLang();
  const L = SAY[getLang()] ?? SAY.ar;
  const [items, setItems] = useState([3, 7]);
  const [n, setN] = useState(2);
  const [ev, setEv] = useState({ kind: "push", a: 7, b: 3, line: "put" });
  const next = NUMS[n % NUMS.length];

  function push() {
    if (items.length === CAP) return setEv({ kind: "full", line: "full" });
    setEv({ kind: "push", a: next, b: items.at(-1), line: "put" });
    setItems([...items, next]); setN(n + 1);
  }
  function pop() {
    if (!items.length) return setEv({ kind: "empty", line: "empty" });
    setEv({ kind: "pop", a: items.at(-1), b: items.at(-2), line: "take" });
    setItems(items.slice(0, -1));
  }
  function reset() { setItems([]); setN(0); setEv({ kind: "start", line: "" }); }
  const say = typeof L[ev.kind] === "function" ? L[ev.kind](ev.a, ev.b) : L[ev.kind];

  return (
    <section className="try-board" aria-label={L.label}>
      <div className="try-surface">
        <div className="try-intro">
          <h2>{L.title}</h2>
          <p>{L.what}</p>
          <p className="try-rule"><b dir="ltr">LIFO</b> {L.rule}</p>
        </div>
        <div className="try-say">
          <img src="/img/tutor.webp" alt="" width="52" height="52" />
          <p aria-live="polite" dir={getLang() === "ar" ? "rtl" : "ltr"}>{say}</p>
        </div>
        <div className="try-main" dir="ltr">
          <ol className="try-stack" aria-label={`${L.state}: ${items.join(", ") || "—"}`}>
            {Array.from({ length: CAP }, (_, k) => CAP - 1 - k).map((k) => (
              <li key={k} className={k < items.length ? (k === items.length - 1 ? "on is-top" : "on") : ""}>
                {k < items.length && <span key={`${k}-${items[k]}`}>{items[k]}</span>}
                {k === items.length - 1 && <em>top</em>}
              </li>
            ))}
          </ol>
          <pre className="try-code"><code>{CODE.map(([id, line], i) => <span key={i} className={id && id === ev.line ? "hot" : ""}>{line}{"\n"}</span>)}</code></pre>
        </div>
      </div>
      <div className="try-tray">
        <button type="button" className="try-btn" onClick={push}><bdi dir="ltr">{L.pushBtn(next)}</bdi></button>
        <button type="button" className="try-btn alt" onClick={pop}><bdi dir="ltr">pop()</bdi></button>
        <button type="button" className="link" onClick={reset}>{L.reset}</button>
      </div>
    </section>
  );
}
