import { useEffect, useRef, useState } from "react";
import { api, errorText, trialDaysLeft } from "../lib/api.js";
import { daysText, formatDate, t, useLang } from "../lib/i18n.js";
import { isPaid } from "./Library.jsx";
import Payment from "./Payment.jsx";
import Exams from "./Exams.jsx";
import Assessments from "./Assessments.jsx";
import Snap from "./Snap.jsx";
import { uploadLecture } from "../lib/upload.js";

const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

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

  const [shares, setShares] = useState({});
  const [pageInfo, setPageInfo] = useState("");
  const [code, setCode] = useState("");
  async function upload(fileList) {
    const files = [...(fileList ?? [])];
    if (!files.length) return;
    setMsg(null); setProgress(0);
    try {
      let opened = false;
      const { id, parsed } = await uploadLecture(subjectId, files, (p, n, total) => { setProgress(p); if (total) setPageInfo(t("up.page_of", { n, total })); }, (earlyId) => { opened = true; onOpenDoc(earlyId); });
      if (opened) return;
      if (parsed.skippedOcr) setMsg({ ok: false, text: t("up.skipped_ocr", { n: parsed.skippedOcr, max: parsed.ocrPages }) });
      if (parsed.ocrPages) setMsg({ ok: true, text: t("subj.ocr_done", { n: parsed.ocrPages }) });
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
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
            onClick={(e) => { if (progress === null && !e.target.closest("label, button, input, form, a")) input.current?.click(); }}>
            <span className="drop-icon" aria-hidden="true">⇪</span>
            <h2>{TOUCH ? t("subj.upload.title_phone") : t("subj.upload.title")}</h2>
            {!TOUCH && <p className="muted">{t("subj.upload.or")}</p>}
            <div className="upload-btns">
              <label className="file-btn">
                {t("subj.upload.btn")}
                <input ref={input} type="file" multiple accept="application/pdf,.pdf,image/*" onChange={(e) => upload(e.target.files)} disabled={progress !== null} />
              </label>
              <label className="file-btn ghost">
                📷 {t("subj.upload.camera")}
                <input type="file" accept="image/*" capture="environment" onChange={(e) => upload(e.target.files)} disabled={progress !== null} />
              </label>
            </div>
            <p className="hint">🛡 {t("subj.upload.note")}</p>
            {progress !== null && (
              <div className="upload-row">
                <span className="muted">{t("subj.upload.progress")} {pageInfo}</span>
                <div className="progress" role="progressbar" aria-label={t("subj.upload.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                  <span style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <span>{Math.round(progress * 100)}%</span>
              </div>
            )}
            <p role="status" className={msg ? (msg.ok ? "ok" : "err") : "sr"}>{msg?.text}</p>
            <form className="import-code" onSubmit={async (e) => {
              e.preventDefault(); setMsg(null);
              try { const id = await api.importShared(code, subjectId); setCode(""); onOpenDoc(id); }
              catch (e2) { setMsg({ ok: false, text: errorText(e2) }); }
            }}>
              <label>{t("share.have_code")}
                <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="ABCD2345" dir="ltr" />
              </label>
              <button className="ghost" disabled={code.trim().length !== 8}>{t("share.add")}</button>
            </form>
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
                    {!subject.course_id && (shares[d.id]
                      ? <span className="share-code" role="status">{t("share.code")}: <b dir="ltr">{shares[d.id]}</b>
                          <button className="link" onClick={() => navigator.clipboard?.writeText(shares[d.id])}>{t("share.copy")}</button>
                          <button className="link" onClick={async () => { await api.unshareDocument(d.id); setShares({ ...shares, [d.id]: undefined }); }}>{t("share.stop")}</button></span>
                      : <button className="ghost small" onClick={async () => { if (confirm(t("share.confirm", { title: d.title }))) { try { setShares({ ...shares, [d.id]: await api.shareDocument(d.id) }); } catch (e) { setMsg({ ok: false, text: errorText(e) }); } } }}>{t("share.btn")}</button>)}
                    {!subject.course_id && <button className="ghost small" aria-label={`${t("subj.delete")} ${d.title}`}
                      onClick={async () => { if (confirm(t("subj.delete_confirm", { title: d.title }))) { await api.deleteDocument(d.id); load(); } }}>{t("subj.delete")}</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Snap subjectId={subjectId} />
          <Assessments subjectId={subjectId} courseId={subject.course_id} docs={docs ?? []} onPlan={onPlan} />
          <Exams subjectId={subjectId} />
        </div>
        {!paid && <aside><Payment subjectId={subjectId} onPaid={load} /></aside>}
      </div>
    </main>
  );
}
