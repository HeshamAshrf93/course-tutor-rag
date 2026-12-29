import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

// Same rule as the study coach (coach_plan.ts): at least 2 answers, under 60% is weak.
export function levelOf(p) {
  const n = p.right + p.wrong;
  if (n < 2) return p.lesson_done || n ? "ok" : "new";
  const acc = p.right / n;
  return acc < 0.6 ? "weak" : acc >= 0.8 ? "strong" : "ok";
}

/** "مستواك": the student's level in every part of the subject, from their own answers,
 *  with a one-tap way to study the weakest part. */
export default function Mastery({ subjectId, courseId = null, onOpenPart }) {
  useLang();
  const [parts, setParts] = useState(null);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { api.mastery(subjectId, courseId).then(setParts).catch(() => setParts([])); }, [subjectId, courseId]);
  if (!parts || parts.length === 0) return null;

  const answered = parts.filter((p) => p.right + p.wrong > 0);
  const rank = { weak: 0, ok: 1, new: 2, strong: 3 };
  const sorted = [...parts].sort((a, b) => rank[levelOf(a)] - rank[levelOf(b)] || acc(a) - acc(b));
  const weak = sorted.filter((p) => levelOf(p) === "weak");
  const shown = showAll ? sorted : sorted.slice(0, 5);
  const overall = answered.length ? Math.round((100 * answered.reduce((s, p) => s + p.right, 0)) / answered.reduce((s, p) => s + p.right + p.wrong, 0)) : null;

  return (
    <section className="card" aria-labelledby="mastery-h">
      <h2 id="mastery-h" className="card-title">📊 {t("mastery.title")}</h2>
      <p className="muted">{overall === null ? t("mastery.empty") : t("mastery.lead", { n: overall, weak: weak.length })}</p>
      {answered.length > 0 && (
        <ul className="mastery-list">
          {shown.map((p) => {
            const lv = levelOf(p), a = acc(p);
            return (
              <li key={p.section_id} className={`mastery-row m-${lv}`}>
                <span dir="auto"><strong>{p.doc_title}</strong> · {p.chapter || t("mastery.pages", { pages: p.pages })}</span>
                <span className="m-tag">{t(`mastery.${lv}`)}{a !== null ? ` ${a}%` : ""}</span>
                <span className="bar" role="img" aria-label={a === null ? t("mastery.new") : `${a}%`}><span style={{ width: `${a ?? 0}%` }} /></span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mastery-actions">
        {weak.length > 0 && <button className="primary" onClick={() => onOpenPart(weak[0].document_id, weak[0].idx)}>🎯 {t("mastery.study_weak")}</button>}
        <a href="#/memory" className="ghost small btn-link">🧠 {t("mem.title")}</a>
        {sorted.length > 5 && answered.length > 0 && <button className="ghost small" onClick={() => setShowAll(!showAll)}>{showAll ? t("mastery.less") : t("mastery.all", { n: sorted.length })}</button>}
      </div>
    </section>
  );
}

function acc(p) { const n = p.right + p.wrong; return n ? Math.round((100 * p.right) / n) : null; }
