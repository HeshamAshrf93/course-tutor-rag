import { useEffect, useState } from "react";
import { api, errorText, trialDaysLeft } from "../lib/api.js";
import { daysText, formatDate, t, useLang } from "../lib/i18n.js";

export const isPaid = (s) => !!s?.paid_until && new Date(s.paid_until) > new Date();

export function StatusChip({ subject, daysLeft }) {
  if (isPaid(subject)) return <span className="chip ok">▣ {t("chip.open_until", { date: formatDate(subject.paid_until) })}</span>;
  if (daysLeft > 0) return <span className="chip warn">◷ {t("chip.trial_days", { n: daysText(daysLeft) })}</span>;
  return <span className="chip bad">ⓘ {t("chip.trial_ended")}</span>;
}

/** Home: the student's subjects. Each subject is bought once and holds its lectures. */
export default function Library({ profile, onOpenSubject, onReview, onPlan }) {
  useLang();
  const [subjects, setSubjects] = useState(null);
  const [daysLeft, setDaysLeft] = useState(0);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [code, setCode] = useState("");
  const [joinErr, setJoinErr] = useState("");
  const [due, setDue] = useState(0);
  const [todayTasks, setTodayTasks] = useState([]);

  const load = () => api.subjects().then(setSubjects).catch(() => setSubjects([]));
  useEffect(() => { load(); api.session().then((u) => setDaysLeft(trialDaysLeft(u))); api.dueReviews().then((r) => setDue(r.length)).catch(() => {}); api.todayTasks().then(setTodayTasks).catch(() => {}); }, []);

  async function add(e) {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setBusy(true); setErr("");
    try { const id = await api.createSubject(name.trim()); setName(""); onOpenSubject(id); }
    catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  async function join(e) {
    e.preventDefault();
    if (code.trim().length < 6) return;
    setBusy(true); setJoinErr("");
    try { onOpenSubject(await api.joinCourse(code)); }
    catch (e2) { setJoinErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  return (
    <main className="wide" id="main" tabIndex={-1}>
      <section className="hello">
        <img src="/img/tutor.webp" alt="" className="hello-face" width="96" height="96" />
        <div>
          <h1 className="h-underline">{t("home.hello", { name: profile.full_name.split(" ")[0] })}</h1>
          <p className="muted">{profile.university} · {profile.faculty} · {t("home.year", { year: profile.study_year })}</p>
        </div>
      </section>

      {todayTasks.some((x) => x.status === "todo") && (
        <p className="banner ok review-banner">📅 {t("coach.today_banner", { n: todayTasks.filter((x) => x.status === "todo").length, m: todayTasks.filter((x) => x.status === "todo").reduce((n, x) => n + x.minutes, 0) })}
          <button className="primary small" onClick={() => onPlan(todayTasks.find((x) => x.status === "todo").assessment_id)}>{t("coach.open_plan")}</button></p>
      )}
      {due > 0 && (
        <p className="banner warn review-banner">🔁 {t("home.review", { n: due })} <button className="primary small" onClick={onReview}>{t("home.review_btn")}</button></p>
      )}

      <div className="section-head">
        <h2>📖 {t("home.mine")}</h2>
        <p className="info-strip small">ⓘ {t("home.note")}</p>
      </div>

      {subjects === null ? <p className="muted">{t("loading")}</p> : (
        <ul className="subject-grid">
          {subjects.map((s) => (
            <li key={s.id}>
              <button className={`subject-card ${isPaid(s) ? "" : "trial"}`} onClick={() => onOpenSubject(s.id)}>
                <strong dir="auto">{s.name}</strong>
                <StatusChip subject={s} daysLeft={daysLeft} />
              </button>
            </li>
          ))}
          <li>
            <form className="subject-card add" onSubmit={join}>
              <span className="add-icon" aria-hidden="true">🔑</span>
              <label htmlFor="join" className="add-title">{t("join.title")}</label>
              <div className="row-form">
                <input id="join" maxLength={12} dir="ltr" placeholder={t("join.ph")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" />
                <button className="primary" disabled={busy || code.trim().length < 6}>{t("join.btn")}</button>
              </div>
              <p className="hint">{t("join.lead")}</p>
              {joinErr && <p role="alert" className="err">{joinErr}</p>}
            </form>
          </li>
          <li>
            <form className="subject-card add" onSubmit={add}>
              <span className="add-icon" aria-hidden="true">＋</span>
              <label htmlFor="subj" className="add-title">{t("home.add.title")}</label>
              <div className="row-form">
                <input id="subj" maxLength={120} placeholder={t("home.add.ph")} value={name} onChange={(e) => setName(e.target.value)} dir="auto" />
                <button className="primary" disabled={busy || name.trim().length < 2}>{t("home.add.btn")}</button>
              </div>
              <p className="hint">{t("home.add.lead")}</p>
              {err && <p role="alert" className="err">{err}</p>}
            </form>
          </li>
        </ul>
      )}
      {subjects?.length === 0 && <p className="muted">{t("home.empty")}</p>}
    </main>
  );
}
