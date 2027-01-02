import { bidi } from "../lib/bidi.js";
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import { voice } from "../lib/voice.js";
import { optionOrder } from "../lib/shuffle.js";

/** Spaced review: today's due check questions. Right answers push the next review further away; wrong ones bring it back tomorrow. */
export default function Review({ onBack }) {
  useLang();
  const [items, setItems] = useState(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  useEffect(() => { api.dueReviews().then(setItems).catch(() => setItems([])); }, []);
  // A new order each time, so the student remembers the answer and not its place. `j` below is always the original index.
  const order = useMemo(() => (items?.[i] ? optionOrder(items[i].check) : []), [items, i]);

  if (items === null) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  const it = items[i];
  const choose = (j) => {
    if (picked !== null) return;
    setPicked(j);
    voice.play(j === it.check.answer_index ? "correct" : "wrong");
    api.recordAnswer(it.section_id, "review", j, it.check);
  };

  return (
    <main className="wide narrow-main" id="main" tabIndex={-1}>
      <button className="ghost" onClick={onBack}>‹ {t("lesson.back")}</button>
      <h1 className="h-underline">🔁 {t("review.title")}</h1>
      {!it ? <p className="banner ok" role="status">{items.length ? t("review.done") : t("review.empty")}</p> : (
        <section className="card">
          <p className="muted">{t("review.of", { i: i + 1, n: items.length })}{it.title ? ` · ${it.title}` : ""}</p>
          <fieldset className="check">
            <legend className="board-h" dir="auto">{bidi(it.check.question)}</legend>
            {order.map((j) => {
              const o = it.check.options[j];
              const state = picked === null ? "" : j === it.check.answer_index ? "right" : j === picked ? "wrong" : "";
              return (
                <button key={j} className={`opt ${state}`} aria-pressed={picked === j} disabled={picked !== null} onClick={() => choose(j)} dir="auto">
                  <span className="radio" aria-hidden="true" />{bidi(o)}
                </button>
              );
            })}
            {picked !== null && <p className={`explain ${picked === it.check.answer_index ? "ok" : "err"}`} role="status">💡 {bidi(it.check.explain)}</p>}
          </fieldset>
          <button className="primary" disabled={picked === null} onClick={() => { setPicked(null); setI(i + 1); }}>{t("review.next")}</button>
        </section>
      )}
    </main>
  );
}
