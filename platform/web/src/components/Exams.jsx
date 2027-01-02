import { bidi } from "../lib/bidi.js";
import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

/** Our description of a past paper: the text without its last line, and the link from that line. */
function about(text) {
  const url = (text.match(/https:\/\/\S+$/) || [])[0];
  const lines = text.trim().split("\n");
  const source = url ? lines.pop().replace(url, "").replace(/[:：]\s*$/, "") : "";
  return { lines: lines.slice(1), url, source };
}

/** Exam mode: save old exams, then practise new questions in the same style, answered from the lectures. */
export default function Exams({ subjectId }) {
  useLang();
  const [list, setList] = useState([]);
  const [f, setF] = useState({ title: "", body: "", share: true, year: "" });
  const [bank, setBank] = useState([]);
  const [open, setOpen] = useState(false);
  const [quiz, setQuiz] = useState(null);     // { examId, questions, picks } | "loading"
  const [err, setErr] = useState("");
  const load = () => { api.exams(subjectId).then(setList); api.bankExams(subjectId).then(setBank).catch(() => setBank([])); };
  useEffect(() => { load(); }, [subjectId]);

  async function save(e) {
    e.preventDefault();
    setErr("");
    try {
      const id = await api.addExam(subjectId, f.title.trim(), f.body.trim());
      if (f.share) await api.shareExam(id, Number(f.year) || null).catch(() => {});   // reviewed by the admin before anyone sees it
      setF({ title: "", body: "", share: true, year: "" }); setOpen(false); load();
    }
    catch (e2) { setErr(errorText(e2)); }
  }
  async function practice(examId) {
    setErr(""); setQuiz("loading");
    try { const r = await api.examPractice(subjectId, examId); setQuiz({ examId, questions: r.questions, picks: {} }); }
    catch (e2) { setQuiz(null); setErr(errorText(e2)); }
  }

  const done = quiz && quiz !== "loading" && Object.keys(quiz.picks).length === quiz.questions.length;
  const right = done ? quiz.questions.filter((q, i) => quiz.picks[i] === q.answer_index).length : 0;

  return (
    <section className="card exams" aria-labelledby="exam-h">
      <h2 id="exam-h">📝 {t("exam.title")}</h2>
      <p className="muted">{t("exam.lead")}</p>

      {list.length === 0 && !open && <p className="muted">{t("exam.none")}</p>}
      <ul className="lecture-list">
        {list.map((x) => (
          <li key={x.id} className="lecture">
            <span className="lecture-open"><strong dir="auto">{x.title}</strong></span>
            <button className="primary small" disabled={quiz === "loading"} onClick={() => practice(x.id)}>{t("exam.practice")}</button>
            <button className="ghost small" onClick={async () => { await api.deleteExam(x.id); load(); }}>{t("exam.delete")}</button>
          </li>
        ))}
      </ul>

      {bank.length > 0 && (
        <div className="bank">
          <h3>🗂 {t("bank.title")}</h3>
          <p className="muted small-text">{t("bank.lead")}</p>
          <ul className="lecture-list">
            {bank.map((b) => { const a = b.about ? about(b.about) : null; return (
              <li key={b.id} className="lecture">
                <span className="lecture-open"><strong dir="auto">{b.title}</strong>
                  <span className="muted small-text"> · {b.university}{b.year ? ` · ${b.year}` : ""}</span>
                  {b.same_university && <span className="chip ok">{t("bank.same_uni")}</span>}
                  {a && (
                    <details className="small-text">
                      <summary>{t("bank.about")}</summary>
                      {a.lines.map((l, i) => <p key={i} dir="auto">{bidi(l)}</p>)}
                      {a.url && <p className="muted">{a.source}: <a href={a.url} target="_blank" rel="noopener noreferrer">{t("bank.paper")}</a></p>}
                    </details>
                  )}</span>
                <button className="ghost small" disabled={quiz === "loading"} onClick={async () => {
                  try { const id = await api.takeBankExam(b.id, subjectId); load(); practice(id); } catch (e2) { setErr(errorText(e2)); }
                }}>{t("bank.use")}</button>
              </li>
            ); })}
          </ul>
        </div>
      )}

      {open ? (
        <form className="auth-form" onSubmit={save}>
          <label>{t("exam.name")}<input required maxLength={200} placeholder={t("exam.name_ph")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} dir="auto" /></label>
          <label>{t("exam.body")}<textarea required minLength={20} maxLength={20000} rows={7} placeholder={t("exam.body_ph")} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} dir="auto" /></label>
          <label className="inline">{t("bank.year")}<input type="number" min={2000} max={2100} value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} placeholder="2025" /></label>
          <label className="check-line"><input type="checkbox" checked={f.share} onChange={(e) => setF({ ...f, share: e.target.checked })} /> {t("bank.share")}</label>
          <button className="primary" disabled={f.title.trim().length < 1 || f.body.trim().length < 20}>{t("exam.save")}</button>
        </form>
      ) : <button className="ghost" onClick={() => setOpen(true)}>＋ {t("exam.save")}</button>}
      {err && <p role="alert" className="err">{err}</p>}

      {quiz === "loading" && <p className="muted" role="status">{t("exam.preparing")}</p>}
      {quiz && quiz !== "loading" && (
        <div className="quiz">
          {quiz.questions.map((q, i) => {
            const pick = quiz.picks[i];
            return (
              <fieldset key={i} className="check">
                <legend className="board-h" dir="auto">{i + 1}. {bidi(q.question)}</legend>
                {q.options.map((o, j) => {
                  const state = pick === undefined ? "" : j === q.answer_index ? "right" : j === pick ? "wrong" : "";
                  return (
                    <button key={j} className={`opt ${state}`} aria-pressed={pick === j} disabled={pick !== undefined}
                      onClick={() => setQuiz({ ...quiz, picks: { ...quiz.picks, [i]: j } })} dir="auto">
                      <span className="radio" aria-hidden="true" />{bidi(o)}
                    </button>
                  );
                })}
                {pick !== undefined && <p className={`explain ${pick === q.answer_index ? "ok" : "err"}`}>💡 {bidi(q.explain)} <span className="source-tag small">📖 {t("exam.page", { page: q.page })}</span></p>}
              </fieldset>
            );
          })}
          {done && <p className="banner ok" role="status">{t("exam.score", { right, total: quiz.questions.length })}</p>}
          <div className="admin-actions">
            <button className="primary" onClick={() => practice(quiz.examId)}>{t("exam.again")}</button>
            <button className="ghost" onClick={() => setQuiz(null)}>{t("exam.close")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
