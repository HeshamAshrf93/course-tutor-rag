import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import { daysLeft } from "./Assessments.jsx";
import Icon from "./Icons.jsx";
import CalendarSync, { googleExamLink } from "./CalendarSync.jsx";

const KIND_ICON = { study: "book", practice: "target", review: "clock", weakness: "alert", mock: "funnel", rest: "spark" };
const MINUTES = [30, 45, 60, 90, 120, 180];

/** The student's day-by-day study plan for one assessment, made by the Study Coach agent. */
export default function Plan({ assessmentId, onOpenLesson, onBack }) {
  useLang();
  const [a, setA] = useState(undefined);
  const [plan, setPlan] = useState(null);
  const [minutes, setMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = () => api.plan(assessmentId).then((p) => { setPlan(p); if (p.summary?.minutes_per_day) setMinutes(p.summary.minutes_per_day); });
  useEffect(() => { api.assessment(assessmentId).then(setA); load(); }, [assessmentId]);

  async function make() {
    setBusy(true); setErr("");
    try { await api.makePlan(assessmentId, minutes); await load(); }
    catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  }
  async function toggle(task) {
    const next = task.status === "done" ? "todo" : "done";
    setPlan({ ...plan, tasks: plan.tasks.map((x) => (x.id === task.id ? { ...x, status: next } : x)) });
    try { await api.setTaskStatus(task.id, next); } catch { load(); }
  }

  if (a === undefined) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!a) return <main className="wide" id="main"><p>{t("subj.missing")}</p></main>;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  const tasks = plan?.tasks ?? [];
  const done = tasks.filter((x) => x.status === "done").length;
  const pct = tasks.length ? Math.round((100 * done) / tasks.length) : 0;
  const byDay = tasks.reduce((m, x) => ((m[x.day] ??= []).push(x), m), {});
  const days = Object.keys(byDay).sort();
  const s = plan?.summary;

  return (
    <main className="wide dash" id="main" tabIndex={-1}>
      <button className="ghost" onClick={onBack}>‹ {t("lesson.back")}</button>
      <div className="dash-head">
        <div>
          <h1 className="h-underline" dir="auto">{t("coach.plan_title", { title: a.title })}</h1>
          <p className="muted">{t(`coach.k.${a.kind}`)} · {formatDate(a.due_date)} · <b>{t("coach.days_left", { n: daysLeft(a.due_date) })}</b>
            {" · "}<a href={googleExamLink(a)} target="_blank" rel="noopener">📅 {t("cal.add_exam")}</a></p>
        </div>
        <div className="dash-tools">
          <label className="inline">{t("coach.minutes")}
            <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {MINUTES.map((m) => <option key={m} value={m}>{t("coach.min_n", { n: m })}</option>)}
            </select>
          </label>
          <button className="primary" onClick={make} disabled={busy}><Icon name="spark" size={18} /> {busy ? t("coach.thinking") : tasks.length ? t("coach.remake") : t("coach.make")}</button>
        </div>
      </div>
      {err && <p role="alert" className="err">{err}</p>}
      {busy && <p className="info-strip" role="status">🤖 {t("coach.agent_working")}</p>}

      {a.scope_note && <p className="info-strip" dir="auto">📌 {t("coach.doctor_said")}: {a.scope_note}</p>}

      {s?.missing?.length > 0 && (
        <section className="card missing" aria-labelledby="miss-h">
          <h2 id="miss-h" className="card-title"><Icon name="alert" /> {t("coach.missing")}</h2>
          <ul className="weak-list">{s.missing.map((x, i) => <li key={i} dir="auto">📄 {x}</li>)}</ul>
          <p className="muted small-text">{t("coach.missing_hint")}</p>
        </section>
      )}

      {s && (
        <section className="card insight" aria-labelledby="sum-h">
          <h2 id="sum-h" className="card-title"><Icon name="spark" /> {t("coach.strategy")}</h2>
          <p dir="auto">{s.strategy}</p>
          {s.focus?.length > 0 && <><h3 className="mini-h">{t("coach.focus")}</h3><ul className="chips-list">{s.focus.map((x, i) => <li key={i} className="chip ok" dir="auto">{x}</li>)}</ul></>}
          {s.weak?.length > 0 && <><h3 className="mini-h">{t("coach.weak")}</h3><ul className="weak-list">{s.weak.map((x, i) => <li key={i} dir="auto">⚠ {x}</li>)}</ul></>}
          <p className="muted small-text">{s.mode === "agent" ? t("coach.by_agent", { steps: (s.steps || []).length }) : t("coach.by_fallback")}</p>
        </section>
      )}

      {tasks.length > 0 && <CalendarSync />}

      {tasks.length === 0 ? <p className="muted">{t("coach.empty")}</p> : (
        <>
          <div className="plan-progress">
            <span>{t("coach.progress", { done, total: tasks.length })}</span>
            <div className="progress" role="progressbar" aria-label={t("coach.progress", { done, total: tasks.length })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
            <b>{pct}%</b>
          </div>
          <ol className="plan-days">
            {days.map((d) => {
              const mins = byDay[d].reduce((n, x) => n + x.minutes, 0);
              return (
                <li key={d} className={`card plan-day ${d === today ? "today" : ""} ${d < today ? "past" : ""}`}>
                  <div className="plan-day-head">
                    <h2>{d === today ? t("coach.today") : formatDate(d)}</h2>
                    <span className="muted small-text">{t("coach.min_n", { n: mins })}</span>
                  </div>
                  <ul className="task-list">
                    {byDay[d].map((x) => (
                      <li key={x.id} className={`task ${x.status}`}>
                        <label className="task-check">
                          <input type="checkbox" checked={x.status === "done"} onChange={() => toggle(x)} />
                          <span className="sr">{t("coach.mark_done")}</span>
                        </label>
                        <span className={`task-kind k-${x.kind}`}><Icon name={KIND_ICON[x.kind] || "book"} size={16} /> {t(`coach.t.${x.kind}`)}</span>
                        <div className="task-body">
                          <strong dir="auto">{x.title}</strong>
                          {x.detail && <span className="muted small-text" dir="auto">{x.detail}</span>}
                        </div>
                        <span className="muted small-text">{t("coach.min_n", { n: x.minutes })}</span>
                        {x.document_id && <button className="ghost small" onClick={() => onOpenLesson(x.document_id, x.section_idx ?? 0)}>{t("coach.start")}</button>}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </main>
  );
}
