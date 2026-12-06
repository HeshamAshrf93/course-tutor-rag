import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import { uploadLecture } from "../lib/upload.js";

/**
 * The "+" button: upload a lecture (PDF or photos), photograph one, snap a problem, or join a professor's course.
 * After choosing files the student picks the subject (or names a new one), then it uploads and opens the lecture.
 */
export default function UploadMenu({ subjects, onOpenDoc, onSnap, onJoin, onSubjectsChanged }) {
  useLang();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState(null);
  const [target, setTarget] = useState("");
  const [newName, setNewName] = useState("");
  const [progress, setProgress] = useState(null);
  const [pageInfo, setPageInfo] = useState("");
  const [err, setErr] = useState("");
  const wrap = useRef(null), dlg = useRef(null), pick = useRef(null), cam = useRef(null), firstItem = useRef(null);
  const own = (subjects ?? []).filter((s) => !s.course_id);

  useEffect(() => {
    if (!open) return;
    firstItem.current?.focus();
    const close = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("pointerdown", close); addEventListener("keydown", esc);
    return () => { removeEventListener("pointerdown", close); removeEventListener("keydown", esc); };
  }, [open]);

  function chosen(list) {
    const arr = [...(list ?? [])];
    if (!arr.length) return;
    setOpen(false); setErr(""); setFiles(arr);
    setTarget(own[0]?.id ?? "new"); setNewName("");
    dlg.current?.showModal();
  }
  function cancel() { if (progress !== null) return; dlg.current?.close(); setFiles(null); if (pick.current) pick.current.value = ""; if (cam.current) cam.current.value = ""; }

  async function go(e) {
    e.preventDefault();
    setErr("");
    let subjectId = target;
    try {
      if (target === "new") {
        if (newName.trim().length < 2) { setErr(t("home.add.need_name")); return; }
        subjectId = await api.createSubject(newName.trim());
        onSubjectsChanged?.();
      }
      setProgress(0);
      let opened = false;
      const openEarly = (id) => { opened = true; dlg.current?.close(); setFiles(null); onOpenDoc(id); };
      const { id, parsed } = await uploadLecture(subjectId, files, (p, n, total) => { setProgress(p); if (total) setPageInfo(t("up.page_of", { n, total })); }, openEarly);
      if (parsed.skippedOcr) alert(t("up.skipped_ocr", { n: parsed.skippedOcr, max: parsed.ocrPages }));
      if (!opened) openEarly(id);
    } catch (e2) { setErr(errorText(e2)); }
    finally { setProgress(null); }
  }

  const item = (icon, label, onClick, ref) => (
    <li role="none"><button type="button" role="menuitem" ref={ref} onClick={onClick}><span aria-hidden="true">{icon}</span>{label}</button></li>
  );

  return (
    <div className="upload-menu" ref={wrap}>
      <button type="button" className="primary plus-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">＋</span> {t("up.btn")}
      </button>
      {open && (
        <ul className="menu" role="menu" aria-label={t("up.btn")}>
          {item("📄", t("up.files"), () => pick.current?.click(), firstItem)}
          {item("📷", t("up.camera"), () => cam.current?.click())}
          {item("✨", t("up.snap"), () => { setOpen(false); onSnap(); })}
          {onJoin && item("🔑", t("up.join"), () => { setOpen(false); onJoin(); })}
        </ul>
      )}
      <input ref={pick} type="file" multiple accept="application/pdf,.pdf,image/*" hidden onChange={(e) => chosen(e.target.files)} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => chosen(e.target.files)} />

      <dialog ref={dlg} className="up-dialog" aria-labelledby="up-h" onCancel={(e) => { e.preventDefault(); cancel(); }}>
        <form onSubmit={go}>
          <h2 id="up-h">{t("up.which")}</h2>
          {files && <p className="muted small-text" dir="auto">📎 {files.length === 1 ? files[0].name : t("up.n_photos", { n: files.length })}</p>}
          <fieldset className="up-subjects">
            <legend className="sr">{t("up.which")}</legend>
            {own.map((s) => (
              <label key={s.id} className="check-row"><input type="radio" name="subj" value={s.id} checked={target === s.id} onChange={() => setTarget(s.id)} /> <span dir="auto">{s.name}</span></label>
            ))}
            <label className="check-row"><input type="radio" name="subj" value="new" checked={target === "new"} onChange={() => setTarget("new")} /> {t("up.new")}</label>
            {target === "new" && <input autoFocus aria-label={t("up.new_name")} placeholder={t("home.add.ph")} maxLength={120} value={newName} onChange={(e) => setNewName(e.target.value)} dir="auto" />}
          </fieldset>
          {progress !== null && <div className="progress" role="progressbar" aria-label={t("subj.upload.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
          {progress !== null && pageInfo && <p className="muted small-text" role="status">{pageInfo}</p>}
          {err && <p role="alert" className="err">{err}</p>}
          <div className="up-actions">
            <button type="button" className="ghost" onClick={cancel} disabled={progress !== null}>{t("up.cancel")}</button>
            <button className="primary" disabled={progress !== null}>{progress !== null ? t("subj.upload.progress") : t("up.go")}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
