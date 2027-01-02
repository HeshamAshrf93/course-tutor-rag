import { bidi } from "../lib/bidi.js";
import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import { slideFile } from "../lib/slidefile.js";

/** Translate / explain buttons for one piece of text or picture, with "I don't get it" asking for a simpler one each time. */
export function SlideHelp({ documentId, page, text, image, start = null }) {
  useLang();
  const [res, setRes] = useState(null);       // { mode, answer: { readable, answer, terms } }
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const turn = useRef(0);
  useEffect(() => { turn.current++; setRes(null); setErr(""); setBusy(""); }, [text, image, page]);

  async function ask(mode, previous = "") {
    const me = ++turn.current;
    setBusy(mode); setErr("");
    try { const answer = await api.slideHelp({ document_id: documentId, page, mode, text, image, previous }); if (me === turn.current) setRes({ mode, answer }); }
    catch (e) { if (me === turn.current) setErr(errorText(e)); }
    finally { if (me === turn.current) setBusy(""); }
  }
  const got = res?.answer?.readable;
  return (
    <div className="slide-help">
      <div className="slide-acts">
        {start ? !got && <button className="ghost small" disabled={!!busy} onClick={() => ask("simpler", start)}>🤔 {t("slide.step")}</button> : <>
          <button className="primary small" disabled={!!busy} onClick={() => ask("explain")}>{t("slide.explain")}</button>
          <button className="ghost small" disabled={!!busy} onClick={() => ask("translate")}>{t("slide.translate")}</button></>}
      </div>
      <div aria-live="polite">
        {busy && <p className="muted">{t("slide.busy")}</p>}
        {err && <p className="err">{err}</p>}
        {!busy && res && !got && <p className="err">{t("slide.unreadable")}</p>}
        {!busy && got && <div className="slide-answer">
          <p dir="auto">{bidi(res.answer.answer)}</p>
          {res.answer.terms.length > 0 && <dl>{res.answer.terms.map((x) => <div key={x.term}><dt dir="ltr">{x.term}</dt><dd dir="auto">{x.meaning}</dd></div>)}</dl>}
          <button className="ghost small" onClick={() => ask(res.mode === "translate" ? "explain" : "simpler", res.answer.answer)}>🤔 {t("slide.simpler")}</button>
        </div>}
      </div>
    </div>
  );
}

const clamp = (v) => Math.min(1, Math.max(0, v));

/** The student's own slide, from his device. Drag over a part, or tap a paragraph. */
export default function Slide({ documentId, page: wanted, pageCount }) {
  useLang();
  const [view, setView] = useState(undefined);  // undefined = looking for the file, null = not on this device
  const [page, setPage] = useState(wanted || 1);
  const [sel, setSel] = useState(null);          // { x, y, w, h } as fractions of the page
  const [picked, setPicked] = useState(null);    // { text } or { image }
  const [note, setNote] = useState("");
  const canvas = useRef(null), box = useRef(null), items = useRef([]), from = useRef(null);

  async function show(files) {
    try { const { openSlides } = await import("../lib/slideview.js"); setView(await openSlides(files)); }
    catch { setView(null); setNote(t("slide.bad_file")); }
  }
  useEffect(() => { let on = true; slideFile.get(documentId).then((f) => { if (on) f?.length ? show(f) : setView(null); }); return () => { on = false; }; }, [documentId]);
  useEffect(() => () => { view?.close(); }, [view]);
  useEffect(() => { if (wanted) setPage(wanted); }, [wanted]);   // follows the lesson
  useEffect(() => {
    if (!view) return;
    setSel(null); setPicked(null); items.current = [];
    let on = true;
    view.draw(canvas.current, Math.min(page, view.pages), box.current.clientWidth || 700).then((r) => { if (on) items.current = r.items; }).catch(() => {});
    return () => { on = false; };
  }, [view, page]);

  async function choose(list) {
    const files = [...list];
    if (!files.length) return;
    setNote("");
    await slideFile.put(documentId, files);
    await show(files);
  }
  const at = (e) => { const b = canvas.current.getBoundingClientRect(); return { x: clamp((e.clientX - b.left) / b.width), y: clamp((e.clientY - b.top) / b.height) }; };
  const rect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  async function take(r) {
    const { textIn, cropOf } = await import("../lib/slideview.js");
    const text = textIn(items.current, r);
    // A big area with almost no words is a drawing or a photographed page: send the picture of that part instead.
    setSel(r); setPicked(text.length >= 2 && !(text.length < 12 && r.w * r.h > 0.04) ? { text: text.slice(0, 3000) } : { image: cropOf(canvas.current, r) });
  }
  async function up(e) {
    const a = from.current; from.current = null;
    if (!a) return;
    const b = at(e), r = rect(a, b);
    if (r.w > 0.02 && r.h > 0.008) { take(r); return; }
    const { lineAt } = await import("../lib/slideview.js");
    const line = lineAt(items.current, b.x, b.y);
    if (line) take(line); else { setSel(null); setPicked(null); }
  }

  if (view === undefined) return <section className="card slide"><p className="muted">{t("loading")}</p></section>;
  const last = view?.pages ?? 1, n = Math.min(page, last);
  return (
    <section className="card slide" aria-labelledby="slide-h">
      <h2 id="slide-h">{t("slide.title")}</h2>
      {note && <p className="err" role="alert">{note}</p>}
      {!view ? <>
        <p>{t("slide.pick_lead")}</p>
        <label className="file-btn">{t("slide.pick")}<input type="file" multiple accept="application/pdf,.pdf,image/*" onChange={(e) => choose(e.target.files)} /></label>
        <p className="hint">🛡 {t("slide.private")}</p>
      </> : <>
        {pageCount > 0 && pageCount !== last && <p className="banner warn">{t("slide.other_file", { a: last, b: pageCount })} <label className="link file-link">{t("slide.change")}<input type="file" className="sr" multiple accept="application/pdf,.pdf,image/*" onChange={(e) => choose(e.target.files)} /></label></p>}
        <p className="muted small-text">{t("slide.how")}</p>
        <div className="slide-page" ref={box} onPointerDown={(e) => { if (e.button) return; from.current = at(e); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (from.current) { const r = rect(from.current, at(e)); if (r.w > 0.02) { setPicked(null); setSel(r); } } }}
          onPointerUp={up} onPointerCancel={() => { from.current = null; setSel(null); setPicked(null); }}>
          <canvas ref={canvas} role="img" aria-label={t("slide.page", { n, total: last })} />
          {sel && <span className="slide-sel" style={{ left: `${sel.x * 100}%`, top: `${sel.y * 100}%`, width: `${sel.w * 100}%`, height: `${sel.h * 100}%` }} />}
        </div>
        <div className="slide-nav">
          <button className="ghost small" disabled={n <= 1} onClick={() => setPage(n - 1)}>{t("slide.prev")}</button>
          <span>{t("slide.page", { n, total: last })}</span>
          <button className="ghost small" disabled={n >= last} onClick={() => setPage(n + 1)}>{t("slide.next")}</button>
          <button className="ghost small" onClick={() => take({ x: 0, y: 0, w: 1, h: 1 })}>{t("slide.whole")}</button>
        </div>
        {picked && <>
          {picked.text && <blockquote dir="auto">{picked.text.length > 220 ? `${picked.text.slice(0, 220)}…` : picked.text}</blockquote>}
          <SlideHelp documentId={documentId} page={n} text={picked.text ?? ""} image={picked.image ?? ""} />
        </>}
      </>}
    </section>
  );
}
