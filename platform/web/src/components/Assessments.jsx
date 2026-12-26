import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";
import { ExamLink } from "./CalendarSync.jsx";

export const KINDS = ["quiz", "midterm", "final", "practical", "other"];
export const daysLeft = (due) => {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  return Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
};

/**
 * Upcoming quizzes/midterms. Student mode: own + the professor's (read-only) with a "study plan" button.
 * Professor mode (courseId only): set course-wide assessments with the lectures in scope and a focus note.
 */
export default function Assessments({ subjectId = null, courseId = null, docs = [], professor = false, onPlan }) {
  useLang();
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ kind: "midterm", title: "", due_date: "", document_ids: [], scope_note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = () => api.assessments({ subjectId: professor ? null : subjectId, courseId }).then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, [subjectId, courseId]);

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  const ok = f.title.trim().length >= 2 && f.due_date >= today;
  const toggleDoc = (id) => setF({ ...f, document_ids: f.document_ids.includes(id) ? f.document_ids.filter((x) => x !== id) : [...f.document_ids, id] });

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await api.addAssessment({ ...f, subjectId: professor ? null : subjectId, courseId: professor ? courseId : null });
      setF({ kind: "midterm", title: "", due_date: "", document_ids: [], scope_note: "" }); setOpen(false); load();
    } catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  const upcoming = (list ?? []).filter((a) => daysLeft(a.due_date) >= 0);
  return (
    <section className="card assessments" aria-labelledby="as-h">
      <div className="card-top">
        <h2 id="as-h" className="card-title"><Icon name="clock" /> {professor ? t("coach.course_exams") : t("coach.upcoming")}</h2>
        <button className="ghost small" onClick={() => setOpen(!open)} aria-expanded={open}>＋ {t("coach.add")}</button>
      </div>
      <p className="muted small-text">{professor ? t("coach.prof_lead") : t("coach.lead")}</p>

      {open && (
        <form className="assess-form" onSubmit={save}>
          <label>{t("coach.kind")}
            <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              {KINDS.map((k) => <option key={k} value={k}>{t(`coach.k.${k}`)}</option>)}
            </select>
          </label>
          <label>{t("coach.title")}
            <input required maxLength={120} value={f.title} placeholder={t("coach.title_ph")} onChange={(e) => setF({ ...f, title: e.target.value })} dir="auto" />
          </label>
          <label>{t("coach.date")}
            <input type="date" required min={today} value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
          </label>
          {docs.length > 0 && (
            <fieldset className="doc-picks">
              <legend>{t("coach.scope")}</legend>
              <p className="hint">{t("coach.scope_hint")}</p>
              {docs.map((d) => (
                <label key={d.id} className="check-row"><input type="checkbox" checked={f.document_ids.includes(d.id)} onChange={() => toggleDoc(d.id)} /> <span dir="auto">{d.title}</span></label>
              ))}
            </fieldset>
          )}
          <label className="full">{t("coach.note")}
            <textarea rows={3} maxLength={2000} value={f.scope_note} placeholder={t("coach.note_ph")} onChange={(e) => setF({ ...f, scope_note: e.target.value })} dir="auto" />
          </label>
          <button className="primary" disabled={busy || !ok}>{t("coach.save")}</button>
          {err && <p role="alert" className="err">{err}</p>}
        </form>
      )}

      {list === null ? <p className="muted">{t("loading")}</p> : upcoming.length === 0 ? <p className="muted">{t("coach.none")}</p> : (
        <ul className="assess-list">
          {upcoming.map((a) => {
            const n = daysLeft(a.due_date);
            const fromDoctor = !!a.course_id && !professor;
            return (
              <li key={a.id} className="assess-item">
                <div className={`countdown ${n <= 3 ? "soon" : ""}`}><b>{n}</b><span>{t("coach.days")}</span></div>
                <div className="assess-body">
                  <strong dir="auto">{a.title}</strong>
                  <span className="muted small-text">{t(`coach.k.${a.kind}`)} · {formatDate(a.due_date)}{a.document_ids?.length ? ` · ${t("coach.n_lectures", { n: a.document_ids.length })}` : ""}</span>
                  {fromDoctor && <span className="chip ok">{t("coach.from_doctor")}</span>}
                  {a.scope_note && <p className="scope-note" dir="auto">📌 {a.scope_note}</p>}
                </div>
                <div className="admin-actions">
                  {!professor && <button className="primary small" onClick={() => onPlan(a.id)}>{t("coach.plan_btn")}</button>}
                  {!professor && <ExamLink a={a} />}
                  {(!a.course_id || professor) && <button className="icon-btn danger" aria-label={`${t("subj.delete")} ${a.title}`}
                    onClick={async () => { if (confirm(t("coach.delete_confirm", { title: a.title }))) { await api.deleteAssessment(a.id); load(); } }}><Icon name="trash" size={18} /></button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
