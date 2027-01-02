import { bidi } from "../lib/bidi.js";
import { useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";

/** "Explain this problem": the student photographs a problem from the board/sheet and Mo3ed explains it step by step. */
export default function Snap({ subjectId }) {
  useLang();
  const [preview, setPreview] = useState(null);
  const [dataUrl, setDataUrl] = useState(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState(null);
  const [showCheck, setShowCheck] = useState(false);
  const input = useRef(null);

  async function pick(file) {
    if (!file) return;
    setErr(""); setRes(null);
    if (!file.type.startsWith("image/")) { setErr(t("err.bad_image")); return; }
    try {
      const { fileToCanvas, toDataUrl } = await import("../lib/ocr.js");
      const url = toDataUrl(await fileToCanvas(file));
      setDataUrl(url); setPreview(url);
    } catch { setErr(t("err.bad_image")); }
  }
  async function ask(e) {
    e.preventDefault();
    setBusy(true); setErr(""); setRes(null); setShowCheck(false);
    try { setRes(await api.explainImage(subjectId, dataUrl, q.trim())); }
    catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  return (
    <section className="card snap" aria-labelledby="snap-h">
      <h2 id="snap-h" className="card-title"><Icon name="spark" /> {t("snap.title")}</h2>
      <p className="muted small-text">{t("snap.lead")}</p>
      <form onSubmit={ask} className="snap-form">
        <label className="file-btn ghost">
          📷 {preview ? t("snap.change") : t("snap.pick")}
          <input ref={input} type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {preview && <img className="snap-preview" src={preview} alt={t("snap.preview_alt")} />}
        <label>{t("snap.question")}
          <input value={q} maxLength={500} onChange={(e) => setQ(e.target.value)} placeholder={t("snap.question_ph")} dir="auto" />
        </label>
        <button className="primary" disabled={!dataUrl || busy}>{busy ? t("snap.thinking") : t("snap.ask")}</button>
      </form>
      {err && <p role="alert" className="err">{err}</p>}
      {res && (
        <div className="snap-answer" aria-live="polite">
          {!res.readable && <p className="banner warn">⚠ {t("snap.unclear")}</p>}
          {res.problem && <p className="info-strip" dir="auto"><b>{t("snap.problem")}:</b> {bidi(res.problem)}</p>}
          <ol className="snap-steps">
            {res.steps.map((s, i) => <li key={i}><strong dir="auto">{s.title}</strong><p dir="auto" className="pre">{bidi(s.body)}</p></li>)}
          </ol>
          {res.answer && <p className="banner ok" dir="auto">✓ <b>{t("snap.answer")}:</b> {bidi(res.answer)}</p>}
          {res.check?.question && (
            <div className="snap-check">
              <p dir="auto"><b>{t("snap.check")}:</b> {bidi(res.check.question)}</p>
              {showCheck ? <p dir="auto" className="muted">{bidi(res.check.answer)}</p>
                : <button className="ghost small" onClick={() => setShowCheck(true)}>{t("snap.show")}</button>}
            </div>
          )}
          <p className="muted small-text">ⓘ {t("snap.note")}</p>
        </div>
      )}
    </section>
  );
}
