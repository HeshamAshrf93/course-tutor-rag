import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

/** Professor dashboard: courses with a join code, lectures uploaded once for all students, and a usage report. */
export default function Teach({ courseId, onOpen, onBack }) {
  useLang();
  const [teacher, setTeacher] = useState(null);
  useEffect(() => { api.isTeacher().then(setTeacher); }, []);
  if (teacher === null) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!teacher) return <main className="wide" id="main"><p className="info-strip">ⓘ {t("teach.not_teacher")}</p></main>;
  return courseId ? <Course id={courseId} onBack={onBack} /> : <Courses onOpen={onOpen} />;
}

function Courses({ onOpen }) {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ name: "", university: "", faculty: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = () => api.myCourses().then(setList);
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { const id = await api.createCourse({ name: f.name.trim(), university: f.university.trim(), faculty: f.faculty.trim() }); onOpen(id); }
    catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }
  const ok = f.name.trim().length >= 2 && f.university.trim().length >= 2 && f.faculty.trim().length >= 2;

  return (
    <main className="wide" id="main" tabIndex={-1}>
      <h1 className="h-underline">{t("teach.title")}</h1>
      <p className="muted">{t("teach.lead")}</p>
      {list === null ? <p className="muted">{t("loading")}</p> : (
        <ul className="subject-grid">
          {list.map((c) => (
            <li key={c.id}>
              <button className="subject-card" onClick={() => onOpen(c.id)}>
                <strong dir="auto">{c.name}</strong>
                <span className="muted">{c.university} · {c.faculty}</span>
                <span className={c.active ? "chip ok" : "chip bad"}>{t("teach.code")}: <b dir="ltr">{c.join_code}</b></span>
              </button>
            </li>
          ))}
          <li>
            <form className="subject-card add" onSubmit={create}>
              <span className="add-icon" aria-hidden="true">＋</span>
              <span className="add-title">{t("teach.new")}</span>
              {["name", "university", "faculty"].map((k) => (
                <label key={k} className="full">{t(`teach.${k}`)}
                  <input maxLength={120} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} dir="auto" required />
                </label>
              ))}
              <button className="primary" disabled={busy || !ok}>{t("teach.create")}</button>
              {err && <p role="alert" className="err">{err}</p>}
            </form>
          </li>
        </ul>
      )}
      {list?.length === 0 && <p className="muted">{t("teach.none")}</p>}
    </main>
  );
}

function Course({ id, onBack }) {
  const [course, setCourse] = useState(null);
  const [docs, setDocs] = useState(null);
  const [report, setReport] = useState(null);
  const [progress, setProgress] = useState(null);
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState(false);
  const input = useRef(null);

  const load = () => {
    api.myCourses().then((l) => setCourse(l.find((c) => c.id === id) ?? false));
    api.documents(null, id).then(setDocs).catch(() => setDocs([]));
    api.courseReport(id).then(setReport).catch(() => setReport(null));
  };
  useEffect(load, [id]);

  async function upload(file) {
    if (!file) return;
    setMsg(null); setProgress(0);
    try {
      const { readPdf } = await import("../lib/pdf.js");
      const parsed = await readPdf(file, setProgress);
      await api.createDocument({ courseId: id }, file.name.replace(/\.pdf$/i, ""), parsed);
      setMsg(parsed.weakPages.length ? { ok: true, text: t("subj.weak", { n: parsed.weakPages.length, pages: parsed.weakPages.slice(0, 10).join("، ") }) } : null);
      load();
    } catch (e) { setMsg({ ok: false, text: errorText(e) }); }
    finally { setProgress(null); if (input.current) input.current.value = ""; }
  }

  if (course === null) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!course) return <main className="wide" id="main"><p>{t("subj.missing")}</p><button className="ghost" onClick={onBack}>‹ {t("teach.back")}</button></main>;

  const stat = (label, value) => <div className="stat"><span className="stat-v">{value ?? "—"}</span><span className="muted">{label}</span></div>;

  return (
    <main className="wide" id="main" tabIndex={-1}>
      <nav className="crumbs" aria-label="breadcrumb"><button className="link" onClick={onBack}>{t("teach.back")}</button><span aria-hidden="true"> / </span><span dir="auto">{course.name}</span></nav>
      <h1 className="h-underline" dir="auto">{course.name}</h1>

      <section className="card code-card">
        <div>
          <p className="muted">{t("teach.code")}</p>
          <p className="join-code" dir="ltr">{course.join_code}</p>
        </div>
        <div className="admin-actions">
          <button className="primary" onClick={() => { navigator.clipboard?.writeText(course.join_code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? t("teach.copied") : t("teach.copy")}</button>
          <button className="ghost" onClick={async () => { await api.setCourseActive(id, !course.active); load(); }}>{course.active ? t("teach.close") : t("teach.reopen")}</button>
        </div>
      </section>

      <div className="subject-layout">
        <div>
          <section className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}>
            <span className="drop-icon" aria-hidden="true">⇪</span>
            <h2>{t("teach.upload")}</h2>
            <label className="file-btn">{t("subj.upload.btn")}
              <input ref={input} type="file" accept="application/pdf,.pdf" onChange={(e) => upload(e.target.files?.[0])} disabled={progress !== null} />
            </label>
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
          <h2>≣ {t("teach.lectures")}</h2>
          {docs === null ? <p className="muted">{t("loading")}</p> : docs.length === 0 ? <p className="muted">{t("subj.no_lectures")}</p> : (
            <ul className="lecture-list">
              {docs.map((d) => (
                <li key={d.id} className="lecture">
                  <span className="lecture-open"><strong dir="auto">{d.title}</strong><span className="muted">📖 {t("subj.pages", { n: d.page_count })}</span></span>
                  <button className="ghost small" onClick={async () => { if (confirm(t("subj.delete_confirm", { title: d.title }))) { await api.deleteDocument(d.id); load(); } }}>{t("subj.delete")}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="card">
          <h2>📊 {t("teach.report")}</h2>
          {report ? (
            <>
              <div className="stats">
                {stat(t("teach.members"), report.members)}
                {stat(t("teach.paid"), report.paid)}
                {stat(t("teach.active"), report.active_7d)}
                {stat(t("teach.lessons"), report.lessons_done)}
                {stat(t("teach.accuracy"), report.check_accuracy == null ? null : `${report.check_accuracy}%`)}
                {stat(t("teach.due"), t("teach.egp", { n: report.university_due }))}
              </div>
              {report.lectures?.length > 0 && (
                <table className="report-table">
                  <caption className="muted">{t("teach.per_lecture")}</caption>
                  <thead><tr><th scope="col">{t("teach.lectures")}</th><th scope="col">{t("teach.lessons")}</th><th scope="col">{t("teach.accuracy")}</th></tr></thead>
                  <tbody>{report.lectures.map((l, i) => <tr key={i}><td dir="auto">{l.title}</td><td>{l.done}</td><td>{l.accuracy == null ? "—" : `${l.accuracy}%`}</td></tr>)}</tbody>
                </table>
              )}
            </>
          ) : <p className="muted">{t("loading")}</p>}
        </aside>
      </div>
    </main>
  );
}
