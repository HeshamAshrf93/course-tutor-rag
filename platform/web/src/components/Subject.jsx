import { useEffect, useRef, useState } from "react";
import { api, errorText, trialDaysLeft } from "../lib/api.js";
import { daysText, formatDate, t, useLang } from "../lib/i18n.js";
import { isPaid } from "./Library.jsx";
import Payment from "./Payment.jsx";
import Exams from "./Exams.jsx";
import Assessments from "./Assessments.jsx";

export default function Subject({ subjectId, onOpenDoc, onBack, onPlan }) {
  useLang();
  const [subject, setSubject] = useState(undefined);
  const [docs, setDocs] = useState(null);
  const [progress, setProgress] = useState(null);
  const [msg, setMsg] = useState(null);
  const [daysLeft, setDaysLeft] = useState(null);
  const input = useRef(null);

  const load = () => {
    api.subject(subjectId).then((s) => {
      setSubject(s);
      if (s) api.documents(subjectId, s.course_id).then(setDocs).catch(() => setDocs([]));
    });
  };
  useEffect(load, [subjectId]);
  useEffect(() => { api.session().then((u) => setDaysLeft(trialDaysLeft(u))); }, []);

  async function upload(file) {
    if (!file) return;
    setMsg(null); setProgress(0);
    try {
      const { readPdf } = await import("../lib/pdf.js");
      const parsed = await readPdf(file, setProgress);
      const id = await api.createDocument(subjectId, file.name.replace(/\.pdf$/i, ""), parsed);
      if (parsed.weakPages.length) {
        setMsg({ ok: true, text: t("subj.weak", { n: parsed.weakPages.length, pages: parsed.weakPages.slice(0, 10).join("، ") }) });
        load();
      } else onOpenDoc(id);
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  if (subject === undefined) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!subject) return <main className="wide" id="main"><p>{t("subj.missing")}</p><button className="ghost" onClick={onBack}>{t("subj.back")}</button></main>;
  const paid = isPaid(subject);
  const ended = !paid && daysLeft === 0;

  return (
    <main className="wide" id="main" tabIndex={-1}>
      <nav className="crumbs" aria-label="breadcrumb">
        <button className="link" onClick={onBack}>{t("subj.back")}</button><span aria-hidden="true"> / </span><span dir="auto">{subject.name}</span>
      </nav>
      <h1 className="h-underline center" dir="auto">{subject.name}</h1>

      {paid ? <p className="banner ok">▣ {t("subj.paid", { date: formatDate(subject.paid_until) })}</p>
        : ended ? <p className="banner bad">⚠ {t("subj.ended")}</p>
        : daysLeft !== null && <p className="banner warn">◷ {t("subj.trial", { days: daysText(daysLeft) })}</p>}

      <div className={paid ? "subject-layout one" : "subject-layout"}>
        <div>
          {subject.course_id ? <p className="info-strip">ⓘ {t("subj.from_doctor")}</p> : <section className="dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}>
            <span className="drop-icon" aria-hidden="true">⇪</span>
            <h2>{t("subj.upload.title")}</h2>
            <p className="muted">{t("subj.upload.or")}</p>
            <label className="file-btn">
              {t("subj.upload.btn")}
              <input ref={input} type="file" accept="application/pdf,.pdf" onChange={(e) => upload(e.target.files?.[0])} disabled={progress !== null} />
            </label>
            <p className="hint">🛡 {t("subj.upload.note")}</p>
            {progress !== null && (
              <div className="upload-row">
                <span className="muted">{t("subj.upload.progress")}</span>
                <div className="progress" role="progressbar" aria-label={t("subj.upload.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                  <span style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <span>{Math.round(progress * 100)}%</span>
              </div>
            )}
            <p role="status" className={msg ? (msg.ok ? "ok" : "err") : "sr"}>{msg?.text}</p>
          </section>}

          <section aria-labelledby="lecs">
            <h2 id="lecs">≣ {t("subj.lectures")}</h2>
            {docs === null ? <p className="muted">{t("loading")}</p> : docs.length === 0 ? <p className="muted">{t("subj.no_lectures")}</p> : (
              <ul className="lecture-list">
                {docs.map((d) => (
                  <li key={d.id} className="lecture">
                    <button className="lecture-open" onClick={() => onOpenDoc(d.id)}>
                      <strong dir="auto">{d.title}</strong>
                      <span className="muted">📖 {t("subj.pages", { n: d.page_count })}</span>
                    </button>
                    {!subject.course_id && <button className="ghost small" aria-label={`${t("subj.delete")} ${d.title}`}
                      onClick={async () => { if (confirm(t("subj.delete_confirm", { title: d.title }))) { await api.deleteDocument(d.id); load(); } }}>{t("subj.delete")}</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Assessments subjectId={subjectId} courseId={subject.course_id} docs={docs ?? []} onPlan={onPlan} />
          <Exams subjectId={subjectId} />
        </div>
        {!paid && <aside><Payment subjectId={subjectId} onPaid={load} /></aside>}
      </div>
    </main>
  );
}
