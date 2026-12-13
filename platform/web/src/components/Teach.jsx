import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import { BarChart, LineChart } from "./Charts.jsx";
import Icon from "./Icons.jsx";
import Assessments from "./Assessments.jsx";

/** Professor dashboard: course cards, join code, KPIs, activity + accuracy charts, lectures table, upload, AI insight. */
export default function Teach({ courseId, onOpen, isAdmin = false }) {
  useLang();
  const [teacher, setTeacher] = useState(null);
  const [courses, setCourses] = useState(null);
  const loadCourses = () => api.myCourses().then(setCourses);
  useEffect(() => { api.isTeacher().then(setTeacher); loadCourses(); }, []);

  if (teacher === null || courses === null) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!teacher) return <main className="wide" id="main"><p className="info-strip">ⓘ {t("teach.not_teacher")}</p></main>;
  const current = courses.find((c) => c.id === courseId) ?? (courseId ? false : courses[0]);

  return (
    <main className="wide dash" id="main" tabIndex={-1}>
      <h1 className="h-underline">{t("teach.title")}</h1>
      <p className="muted">{t("teach.lead")}</p>
      <CourseCards courses={courses} selected={current?.id} onOpen={onOpen} onCreated={async (id) => { await loadCourses(); onOpen(id); }} />
      {current === false && <p className="muted">{t("subj.missing")}</p>}
      {current && <Course key={current.id} course={current} onChanged={loadCourses} isAdmin={isAdmin} />}
    </main>
  );
}

function CourseCards({ courses, selected, onOpen, onCreated }) {
  const [open, setOpen] = useState(courses.length === 0);
  const [f, setF] = useState({ name: "", university: "", faculty: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = f.name.trim().length >= 2 && f.university.trim().length >= 2 && f.faculty.trim().length >= 2;

  async function create(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { const id = await api.createCourse({ name: f.name.trim(), university: f.university.trim(), faculty: f.faculty.trim() }); setOpen(false); setF({ name: "", university: "", faculty: "" }); onCreated(id); }
    catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <ul className="course-cards" aria-label={t("teach.title")}>
        {courses.map((c) => (
          <li key={c.id}>
            <button className={`course-card ${c.id === selected ? "selected" : ""}`} aria-current={c.id === selected} onClick={() => onOpen(c.id)}>
              <strong dir="auto">{c.name}</strong>
              <span className="muted">{c.university} — {c.faculty}</span>
              <span className="chip ok" dir="ltr">{c.join_code}</span>
            </button>
          </li>
        ))}
        <li><button className="course-card add" onClick={() => setOpen(!open)} aria-expanded={open}>＋ {t("teach.new")}</button></li>
      </ul>
      {open && (
        <form className="card new-course" onSubmit={create}>
          {["name", "university", "faculty"].map((k) => (
            <label key={k}>{t(`teach.${k}`)}
              <input maxLength={120} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} dir="auto" required />
            </label>
          ))}
          <button className="primary" disabled={busy || !ok}>{t("teach.create")}</button>
          {err && <p role="alert" className="err">{err}</p>}
        </form>
      )}
    </>
  );
}

function Kpi({ icon, label, value }) {
  return (
    <div className="kpi">
      <div className="kpi-head"><span>{label}</span><Icon name={icon} /></div>
      <div className="kpi-value">{value ?? "—"}</div>
    </div>
  );
}

function Course({ course, onChanged, isAdmin }) {
  const [report, setReport] = useState(null);
  const [progress, setProgress] = useState(null);
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState(false);
  const input = useRef(null);
  const load = () => api.courseReport(course.id).then(setReport).catch(() => setReport(false));
  useEffect(() => { load(); }, [course.id]);

  async function upload(file) {
    if (!file) return;
    setMsg(null); setProgress(0);
    try {
      const { readPdf } = await import("../lib/pdf.js");
      const parsed = await readPdf(file, setProgress);
      await api.createDocument({ courseId: course.id }, file.name.replace(/\.pdf$/i, ""), parsed);
      setMsg(parsed.weakPages.length ? { ok: true, text: t("subj.weak", { n: parsed.weakPages.length, pages: parsed.weakPages.slice(0, 10).join("، ") }) } : null);
      load();
    } catch (e) { setMsg({ ok: false, text: errorText(e) }); }
    finally { setProgress(null); if (input.current) input.current.value = ""; }
  }

  const lectures = report?.lectures ?? [];
  const rated = lectures.filter((l) => l.accuracy != null && (l.checks ?? 0) >= 5);
  const weakest = rated.length > 1 ? rated.reduce((a, b) => (b.accuracy < a.accuracy ? b : a)) : null;
  const n = (v) => (v == null ? "—" : Number(v).toLocaleString(undefined));

  return (
    <>
      <section className="card code-card" aria-labelledby="code-h">
        <div>
          <h2 id="code-h" className="card-title"><Icon name="users" /> {t("teach.code")}</h2>
          <p className="join-code" dir="ltr">{course.join_code}</p>
        </div>
        <div className="code-side">
          <span className={`chip ${course.active ? "ok" : "bad"}`}>● {course.active ? t("teach.join_open") : t("teach.join_closed")}</span>
          <p className="muted small-text">{t("teach.share_hint")}</p>
        </div>
        <div className="admin-actions">
          <button className="primary" onClick={() => { navigator.clipboard?.writeText(course.join_code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            <Icon name="copy" size={18} /> {copied ? t("teach.copied") : t("teach.copy")}</button>
          <button className="ghost" onClick={async () => { await api.setCourseActive(course.id, !course.active); onChanged(); }}>{course.active ? t("teach.close") : t("teach.reopen")}</button>
        </div>
      </section>

      {isAdmin && <CatalogControl course={course} onChanged={onChanged} />}

      {report === null ? <p className="muted">{t("loading")}</p> : report === false ? <p className="err">{errorText("upstream")}</p> : (
        <>
          <div className="kpi-grid">
            <Kpi icon="users" label={t("teach.members")} value={n(report.members)} />
            <Kpi icon="userPlus" label={t("teach.paid")} value={n(report.paid)} />
            <Kpi icon="bars" label={t("teach.active")} value={n(report.active_7d)} />
            <Kpi icon="play" label={t("teach.lessons")} value={n(report.lessons_done)} />
            <Kpi icon="target" label={t("teach.accuracy")} value={report.check_accuracy == null ? "—" : `${report.check_accuracy}%`} />
            <Kpi icon="coins" label={t("teach.due")} value={t("teach.egp", { n: n(report.university_due) })} />
          </div>

          <div className="chart-row">
            <section className="card" aria-labelledby="ch1">
              <h2 id="ch1" className="card-title"><Icon name="trend" /> {t("teach.daily_active")}</h2>
              <p className="muted small-text">{t("teach.last30")}</p>
              <LineChart labels={(report.daily_active ?? []).map((d) => d.day)} yTitle={t("teach.students_axis")}
                series={[{ values: (report.daily_active ?? []).map((d) => d.n), color: "#1F6F5C", label: t("teach.daily_active") }]}
                label={t("teach.daily_active")} />
            </section>
            <section className="card" aria-labelledby="ch2">
              <h2 id="ch2" className="card-title"><Icon name="bars" /> {t("teach.accuracy_per")}</h2>
              {lectures.length === 0 ? <p className="muted">{t("subj.no_lectures")}</p> : (
                <BarChart bars={lectures.map((l, i) => ({ label: t("teach.lecture_n", { n: i + 1 }), value: l.accuracy }))}
                  label={t("teach.accuracy_per")} flag={weakest ? t("teach.needs_review") : null} />
              )}
            </section>
          </div>

          <section className="card" aria-labelledby="lec-h">
            <h2 id="lec-h" className="card-title"><Icon name="play" /> {t("teach.lectures")}</h2>
            {lectures.length === 0 ? <p className="muted">{t("subj.no_lectures")}</p> : (
              <div className="table-wrap" tabIndex={0} role="region" aria-label={t("admin.table")}>
                <table className="data-table">
                  <thead><tr>
                    <th scope="col">{t("teach.col_title")}</th><th scope="col">{t("teach.col_pages")}</th><th scope="col">{t("teach.lessons")}</th>
                    <th scope="col">{t("teach.col_acc")}</th><th scope="col">{t("teach.col_date")}</th><th scope="col"><span className="sr">{t("subj.delete")}</span></th>
                  </tr></thead>
                  <tbody>
                    {lectures.map((l, i) => (
                      <tr key={l.id} className={weakest?.id === l.id ? "warn-row" : ""}>
                        <td dir="auto">{i + 1}. {l.title}</td><td>{l.pages}</td><td>{n(l.done)}</td>
                        <td>{l.accuracy == null ? "—" : `${l.accuracy}%`}</td><td>{formatDate(l.created_at)}</td>
                        <td><button className="icon-btn danger" aria-label={`${t("subj.delete")} ${l.title}`}
                          onClick={async () => { if (confirm(t("subj.delete_confirm", { title: l.title }))) { await api.deleteDocument(l.id); load(); } }}><Icon name="trash" size={18} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><th scope="row">{t("teach.total")}</th><td>{n(lectures.reduce((s, l) => s + (l.pages || 0), 0))}</td><td>{n(report.lessons_done)}</td><td>{report.check_accuracy == null ? "—" : `${report.check_accuracy}%`}</td><td /><td /></tr></tfoot>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}>
        <span className="drop-icon" aria-hidden="true"><Icon name="upload" /></span>
        <h2>{t("teach.upload")}</h2>
        <p className="muted">{t("subj.upload.or")}</p>
        <label className="file-btn">{t("subj.upload.btn")}
          <input ref={input} type="file" accept="application/pdf,.pdf" onChange={(e) => upload(e.target.files?.[0])} disabled={progress !== null} />
        </label>
        <p className="hint">{t("subj.upload.note")}</p>
        {progress !== null && (
          <div className="upload-row">
            <div className="progress" role="progressbar" aria-label={t("subj.upload.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <span style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <span>{Math.round(progress * 100)}%</span>
          </div>
        )}
        <p role="status" className={msg ? (msg.ok ? "ok" : "err") : "sr"}>{msg?.text}</p>
      </section>

      <Assessments courseId={course.id} docs={lectures.map((l) => ({ id: l.id, title: l.title }))} professor />

      {weakest && (
        <section className="card insight" aria-labelledby="ins-h">
          <h2 id="ins-h" className="card-title"><Icon name="spark" /> {t("teach.insight_title")}</h2>
          <p dir="auto">{t("teach.insight", { n: lectures.indexOf(weakest) + 1, title: weakest.title, acc: weakest.accuracy })}</p>
        </section>
      )}
    </>
  );
}

/** Admin only: publish this course as a ready-made subject for its university, faculty and year. */
function CatalogControl({ course, onChanged }) {
  const [year, setYear] = useState(course.study_year ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function save(on) {
    if (on && !year) { setErr(t("cat.need_year")); document.getElementById("cat-year")?.focus(); return; }
    setBusy(true); setErr("");
    try { await api.setCourseCatalog(course.id, on, year ? Number(year) : null); onChanged(); }
    catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  }
  return (
    <section className="card code-card" aria-labelledby="cat-h">
      <div>
        <h2 id="cat-h" className="card-title">📚 {t("cat.admin_title")}</h2>
        <p className="muted small-text">{t("cat.admin_lead")}</p>
      </div>
      <div className="code-side">
        <span className={`chip ${course.catalog ? "ok" : "warn"}`}>● {course.catalog ? t("cat.published") : t("cat.hidden")}</span>
        <label htmlFor="cat-year" className="small-text">{t("cat.year")}</label>
        <select id="cat-year" value={year} onChange={(e) => setYear(e.target.value)} disabled={busy}>
          <option value="">—</option>
          {[1, 2, 3, 4, 5, 6, 7].map((y) => <option key={y} value={y}>{t("home.year", { year: y })}</option>)}
        </select>
      </div>
      <div className="admin-actions">
        {course.catalog
          ? <><button className="primary" disabled={busy} onClick={() => save(true)}>{t("cat.save")}</button>
              <button className="ghost" disabled={busy} onClick={() => save(false)}>{t("cat.unpublish")}</button></>
          : <button className="primary" disabled={busy} onClick={() => save(true)}>{t("cat.publish")}</button>}
      </div>
      {err && <p role="alert" className="err">{err}</p>}
    </section>
  );
}
