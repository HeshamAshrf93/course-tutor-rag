import Mastery from "./Mastery.jsx";
import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { getLang, daysText, formatDate, t, useLang } from "../lib/i18n.js";
import { isPaid } from "./Library.jsx";
import Quota from "./Quota.jsx";
import Payment from "./Payment.jsx";
import Exams from "./Exams.jsx";
import Assessments from "./Assessments.jsx";
import Snap from "./Snap.jsx";
import Summary from "./Summary.jsx";
import { bg } from "../lib/bgupload.js";

const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

const TABS = ["study", "exams", "summary", "snap"];

export default function Subject({ subjectId, onOpenDoc, onBack, onPlan, focusPay = false }) {
  useLang();
  const [subject, setSubject] = useState(undefined);
  const [docs, setDocs] = useState(null);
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
  useEffect(() => { api.trialDays().then(setDaysLeft).catch(() => {}); }, []);
  // Arriving from "افتح المادة" in a lesson: bring the payment card into view once it exists.
  useEffect(() => {
    if (!focusPay || !subject) return;
    const id = setTimeout(() => { const el = document.getElementById("unlock"); el?.scrollIntoView({ block: "start" }); el?.focus({ preventScroll: true }); }, 50);
    return () => clearTimeout(id);
  }, [focusPay, subject]);

  // Four jobs, four tabs. The last tab is remembered per subject so "back" returns to the same place.
  const [tab, setTabState] = useState(() => { try { const x = sessionStorage.getItem(`mo3ed.tab.${subjectId}`); return TABS.includes(x) ? x : "study"; } catch { return "study"; } });
  const setTab = (k) => { setTabState(k); try { sessionStorage.setItem(`mo3ed.tab.${subjectId}`, k); } catch { /* fine */ } };
  const onTabKey = (e) => {
    const dir = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const k = TABS[(TABS.indexOf(tab) + (getLang() === "ar" ? dir : -dir) + TABS.length) % TABS.length];
    setTab(k); document.getElementById(`tab-${k}`)?.focus();
  };
  const [shares, setShares] = useState({});
  const [code, setCode] = useState("");
  // Uploads run in the background manager, so they keep going if the student leaves this page.
  const [jobs, setJobs] = useState(new Map());
  useEffect(() => bg.subscribe(setJobs), []);
  const myJobs = [...jobs.values()].filter((j) => j.subjectId === subjectId);
  const busy = myJobs.some((j) => j.state === "reading");
  function upload(fileList) {
    const files = [...(fileList ?? [])];
    if (!files.length) return;
    setMsg(null);
    const here = location.hash;
    bg.start(subjectId, files, { onOpen: (docId) => { load(); if (location.hash === here) onOpenDoc(docId); } });
    if (input.current) input.current.value = "";
  }

  if (subject === undefined) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!subject) return <main className="wide" id="main"><p>{t("subj.missing")}</p><button className="ghost" onClick={onBack}>{t("subj.back")}</button></main>;
  const paid = isPaid(subject);
  const toPay = () => { const el = document.getElementById("unlock"); el?.scrollIntoView({ behavior: "smooth", block: "start" }); el?.focus({ preventScroll: true }); };
  const ended = !paid && daysLeft === 0;
  const reviewOnly = paid && subject.access_plan === "review";   // final-review package: no step-by-step lessons or lab

  const uploadBox = subject.course_id ? <p className="info-strip">ⓘ {t("subj.from_doctor")}</p> : <section className="dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
            onClick={(e) => { if (!busy && !e.target.closest("label, button, input, form, a")) input.current?.click(); }}>
            <span className="drop-icon" aria-hidden="true">⇪</span>
            <h2>{TOUCH ? t("subj.upload.title_phone") : t("subj.upload.title")}</h2>
            {!TOUCH && <p className="muted">{t("subj.upload.or")}</p>}
            <div className="upload-btns">
              <label className="file-btn">
                {t("subj.upload.btn")}
                <input ref={input} type="file" multiple accept="application/pdf,.pdf,image/*" onChange={(e) => upload(e.target.files)} disabled={busy} />
              </label>
              <label className="file-btn ghost">
                📷 {t("subj.upload.camera")}
                <input type="file" accept="image/*" capture="environment" onChange={(e) => upload(e.target.files)} disabled={busy} />
              </label>
            </div>
            <p className="hint">🛡 {t("subj.upload.note")}</p>
            {myJobs.map((j) => (
              <div key={j.id} className="upload-row">
                <span className="muted" dir="auto">{j.title} · {j.state === "reading" ? (j.total ? t("up.page_of", { n: j.n, total: j.total }) : t("subj.upload.progress")) : j.state === "done" ? t("up.done") : ""}</span>
                {j.state === "reading" && <div className="progress" role="progressbar" aria-label={t("subj.upload.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(j.p * 100)}><span style={{ width: `${Math.round(j.p * 100)}%` }} /></div>}
                {j.state === "reading" && <span>{Math.round(j.p * 100)}%</span>}
                {j.message && <p className={j.state === "error" ? "err" : "ok"} role="status">{j.message}</p>}
                {j.state !== "reading" && <button className="link" onClick={() => bg.dismiss(j.id)}>{t("up.dismiss")}</button>}
              </div>
            ))}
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
          </section>;

  return (
    <main className="wide" id="main" tabIndex={-1}>
      <nav className="crumbs" aria-label="breadcrumb">
        <button className="link" onClick={onBack}>{t("subj.back")}</button><span aria-hidden="true"> / </span><span dir="auto">{subject.name}</span>
      </nav>
      <h1 className="subject-title"><bdi>{subject.name}</bdi></h1>

      {reviewOnly ? <p className="banner warn">📚 {t("subj.review_only", { date: formatDate(subject.paid_until) })} <button className="primary small" onClick={toPay}>{t("subj.go_term")}</button></p>
        : paid ? <p className="muted subject-state">{t("subj.paid", { date: formatDate(subject.paid_until) })}</p>
        : ended ? <p className="banner bad">⚠ {t("subj.ended")} <button className="primary small" onClick={toPay}>{t("pay.unlock")}</button></p>
        : daysLeft !== null && <p className="banner warn">◷ {t("subj.trial", { days: daysText(daysLeft) })}</p>}

      {!ended && <Quota />}

      <div className={paid && !reviewOnly ? "subject-layout one" : ended ? "subject-layout ended" : "subject-layout"}>
        <div>
          <div className="tabs-4" role="tablist" aria-label={subject.name}>
            {TABS.map((k) => <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} tabIndex={tab === k ? 0 : -1}
              onClick={() => setTab(k)} onKeyDown={onTabKey}>{t(`tab.${k}`)}</button>)}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === "study" && <>
          {docs !== null && (docs.length === 0 || subject.course_id) && uploadBox}
          <section aria-labelledby="lecs">
            <h2 id="lecs">{t("subj.lectures")}</h2>
            {docs === null ? <p className="muted">{t("loading")}</p> : docs.length === 0 ? <p className="muted">{t("subj.no_lectures")}</p> : (
              <ul className="lecture-list">
                {docs.map((d) => (
                  <li key={d.id} className="lecture">
                    <button className="lecture-open" onClick={() => onOpenDoc(d.id)}>
                      <strong dir="auto">{d.title}</strong>
                      <span className="muted">{t("subj.pages", { n: d.page_count })}</span>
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
          <Mastery subjectId={subjectId} courseId={subject.course_id} onOpenPart={(docId, idx) => onOpenDoc(docId, idx)} />
          {docs?.length && !subject.course_id ? <details className="more-upload" open={busy || undefined}><summary>{t("subj.add_lecture")}</summary>
{uploadBox}</details> : null}
          <KindPicker subject={subject} hasDocs={!!docs?.length} onChange={(kind) => setSubject((x) => ({ ...x, kind }))} />
          </>}
          {tab === "exams" && <><Assessments subjectId={subjectId} courseId={subject.course_id} docs={docs ?? []} onPlan={onPlan} /><Exams subjectId={subjectId} /></>}
          {tab === "summary" && <Summary docs={docs ?? []} />}
          {tab === "snap" && <Snap subjectId={subjectId} />}
          </div>
        </div>
        {(!paid || reviewOnly) && <aside id="unlock" tabIndex={-1} aria-label={t("pay.unlock")}><Payment subjectId={subjectId} onPaid={load} /></aside>}
      </div>
    </main>
  );
}

/** What kind of subject this is (programming / problems with numbers / theory). Mo3ed guesses; the student can change it. */
function KindPicker({ subject, hasDocs, onChange }) {
  useLang();
  const asked = useRef(false);
  useEffect(() => {
    if (subject.kind || !hasDocs || asked.current) return;
    asked.current = true;
    api.classifySubject(subject.id).then((k) => k && onChange(k)).catch(() => {});
  }, [subject.kind, hasDocs]);
  if (!hasDocs && !subject.kind) return null;
  return (
    <p className="kind-pick">
      <label htmlFor="kind">{t("kind.label")}</label>{" "}
      <select id="kind" value={subject.kind ?? ""} onChange={async (e) => {
        const before = subject.kind, k = e.target.value;
        onChange(k);
        try { await api.setSubjectKind(subject.id, k); } catch { onChange(before); }
      }}>
        {!subject.kind && <option value="">{t("kind.detecting")}</option>}
        <option value="code">💻 {t("kind.code")}</option>
        <option value="math">🧮 {t("kind.math")}</option>
        <option value="theory">📚 {t("kind.theory")}</option>
      </select>{" "}
      <span className="muted small-text">{subject.kind ? t(`kind.${subject.kind}_hint`) : ""}</span>
    </p>
  );
}
