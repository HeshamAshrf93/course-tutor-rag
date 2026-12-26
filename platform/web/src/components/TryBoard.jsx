import { useState } from "react";
import { getLang, useLang } from "../lib/i18n.js";

/** The landing page's live board: visitors work a real stack or queue and Mo3ed explains each move, with the code line
 *  that just ran lit up. Same numbers in both, so the difference between LIFO and FIFO is what they see.
 *  Everything is pre-written; no AI call and no account. */
const CAP = 4, NUMS = [3, 7, 5, 9, 2, 8];
const CODE = {
  stack: [
    ["", "void push(int x) {"], ["full", "  if (top == 3) return overflow();"], ["put", "  arr[++top] = x;"], ["", "}"],
    ["", "int pop() {"], ["empty", "  if (top == -1) return underflow();"], ["take", "  return arr[top--];"], ["", "}"],
  ],
  queue: [
    ["", "void enqueue(int x) {"], ["full", "  if (count == 4) return overflow();"], ["put", "  arr[(front + count++) % 4] = x;"], ["", "}"],
    ["", "int dequeue() {"], ["empty", "  if (count == 0) return underflow();"], ["take", "  count--; return arr[front++ % 4];"], ["", "}"],
  ],
};
const OPS = { stack: ["push", "pop"], queue: ["enqueue", "dequeue"] };
const RULE = { stack: "LIFO", queue: "FIFO" };
const SAY = {
  ar: {
    pick: "اختار الرسمة", reset: "من الأول",
    stack: {
      title: "الـ Stack", what: "نوع من الـ data structures، يعني طريقة نرص بيها البيانات فوق بعض، زي رصة أطباق.", rule: "دي القاعدة اللي بنستخدمها في الـ Stack: آخر واحد يدخل، أول واحد يخرج.",
      start: "ده stack فاضي. دوس push وشوف إيه اللي هيحصل.",
      put: (x, items) => items.length ? `حطينا ${x} فوق ${items.at(-1)}. الـ top بقى ${x}، لأن آخر حاجة تدخل بتبقى فوق.` : `حطينا ${x}. هو لوحده، يبقى هو الـ top.`,
      take: (x, left) => left.length ? `شلنا ${x} لأنه آخر واحد دخل. دلوقتي ${left.at(-1)} هو اللي فوق.` : `شلنا ${x}، والـ stack فضي تاني.`,
      full: "الـ stack مليان: 4 خانات من 4. ده اسمه overflow، وسؤال مشهور في الامتحان.", empty: "مفيش حاجة نشيلها. ده اسمه underflow.",
      label: "جرّب بنفسك: stack شغّال", state: "محتوى الـ stack من تحت لفوق",
    },
    queue: {
      title: "الـ Queue", what: "نوع من الـ data structures، يعني طريقة نرتّب بيها البيانات ورا بعض، زي طابور العيش.", rule: "دي القاعدة اللي بنستخدمها في الـ Queue: أول واحد يدخل، أول واحد يخرج.",
      start: "ده queue فاضي. دوس enqueue وشوف إيه اللي هيحصل.",
      put: (x, items) => items.length ? `${x} وقف في آخر الطابور ورا ${items.at(-1)}. و${items[0]} لسه أول واحد هيخرج.` : `${x} دخل الطابور لوحده، يبقى هو الأول والأخير.`,
      take: (x, left) => left.length ? `${x} خرج لأنه أول واحد دخل. دلوقتي الدور على ${left[0]}.` : `${x} خرج، والـ queue فضي تاني.`,
      full: "الـ queue مليان: 4 خانات من 4. ده اسمه overflow.", empty: "مفيش حد في الطابور يخرج. ده اسمه underflow.",
      label: "جرّب بنفسك: queue شغّال", state: "محتوى الـ queue من الأول للآخر",
    },
  },
  en: {
    pick: "Choose what to draw", reset: "Start over",
    stack: {
      title: "A stack", what: "is a data structure: a way to pile data up, like a stack of plates.", rule: "The rule a stack uses: last in, first out.",
      start: "This stack is empty. Press push and see what happens.",
      put: (x, items) => items.length ? `We put ${x} on ${items.at(-1)}. ${x} is now the top: the last one in sits on top.` : `We added ${x}. It's alone, so it's the top.`,
      take: (x, left) => left.length ? `We removed ${x} because it went in last. ${left.at(-1)} is on top now.` : `We removed ${x}, and the stack is empty again.`,
      full: "The stack is full: 4 of 4 slots. That's an overflow, a classic exam question.", empty: "There's nothing to remove. That's an underflow.",
      label: "Try it: a working stack", state: "Stack contents, bottom to top",
    },
    queue: {
      title: "A queue", what: "is a data structure: a way to line data up, like people waiting in a queue.", rule: "The rule a queue uses: first in, first out.",
      start: "This queue is empty. Press enqueue and see what happens.",
      put: (x, items) => items.length ? `${x} joined the back, behind ${items.at(-1)}. ${items[0]} is still first to leave.` : `${x} is alone in the queue, so it's both first and last.`,
      take: (x, left) => left.length ? `${x} left because it came first. ${left[0]} is next.` : `${x} left, and the queue is empty again.`,
      full: "The queue is full: 4 of 4 slots. That's an overflow.", empty: "There's nobody in the queue to leave. That's an underflow.",
      label: "Try it: a working queue", state: "Queue contents, front to rear",
    },
  },
};
const FIRST = { items: [3, 7], n: 2, ev: { kind: "put", x: 7, rest: [3] } };

export default function TryBoard() {
  useLang();
  const T = SAY[getLang()] ?? SAY.ar;
  const [kind, setKind] = useState("stack");
  const [{ items, n, ev }, set] = useState(FIRST);
  const L = T[kind], next = NUMS[n % NUMS.length], [add, remove] = OPS[kind], isQueue = kind === "queue";

  function put() {
    if (items.length === CAP) return set({ items, n, ev: { kind: "full" } });
    set({ items: [...items, next], n: n + 1, ev: { kind: "put", x: next, rest: items } });
  }
  function take() {
    if (!items.length) return set({ items, n, ev: { kind: "empty" } });
    const left = isQueue ? items.slice(1) : items.slice(0, -1);
    set({ items: left, n, ev: { kind: "take", x: isQueue ? items[0] : items.at(-1), rest: left } });
  }
  const say = typeof L[ev.kind] === "function" ? L[ev.kind](ev.x, ev.rest) : L[ev.kind];
  // The stack is drawn top first; the queue from its front, on the left.
  const slots = Array.from({ length: CAP }, (_, k) => (isQueue ? k : CAP - 1 - k));
  const tag = (k) => (isQueue ? [k === 0 && "front", k === items.length - 1 && "rear"].filter(Boolean).join(" + ") : k === items.length - 1 ? "top" : "");
  // The one that leaves next is the amber one: that is the whole difference between the two.
  const isNext = (k) => k === (isQueue ? 0 : items.length - 1);

  return (
    <section className="try-board" aria-label={L.label}>
      <div className="try-pick" role="group" aria-label={T.pick}>
        {["stack", "queue"].map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); set(FIRST); }}>{k === "stack" ? "Stack" : "Queue"}</button>)}
      </div>
      <div className="try-surface">
        <div className="try-intro">
          <p><strong>{L.title}</strong> {L.what}</p>
          <p className="try-rule"><b dir="ltr">{RULE[kind]}</b> {L.rule}</p>
        </div>
        <div className="try-say">
          <img src="/img/tutor.webp" alt="" width="52" height="52" />
          <p aria-live="polite" dir={getLang() === "ar" ? "rtl" : "ltr"}>{say}</p>
        </div>
        <div className={`try-main is-${kind}`} dir="ltr">
          <ol key={kind} className="try-stack" aria-label={`${L.state}: ${items.join(", ") || "—"}`}>
            {slots.map((k) => (
              <li key={k} className={k < items.length ? (isNext(k) ? "on is-top" : "on") : ""}>
                {k < items.length && <span key={`${k}-${items[k]}`}>{items[k]}</span>}
                {k < items.length && tag(k) && <em>{tag(k)}</em>}
              </li>
            ))}
          </ol>
          <pre className="try-code"><code>{CODE[kind].map(([id, line], i) => <span key={i} className={id && id === ev.kind ? "hot" : ""}>{line}{"\n"}</span>)}</code></pre>
        </div>
      </div>
      <div className="try-tray">
        <button type="button" className="try-btn" onClick={put}><bdi dir="ltr">{`${add}(${next})`}</bdi></button>
        <button type="button" className="try-btn alt" onClick={take}><bdi dir="ltr">{`${remove}()`}</bdi></button>
        <button type="button" className="link" onClick={() => set({ items: [], n: 0, ev: { kind: "start" } })}>{T.reset}</button>
      </div>
    </section>
  );
}
