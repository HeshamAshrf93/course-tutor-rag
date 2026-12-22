import { useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import Viz from "./Viz.jsx";

const TYPES = { code: ["trace", "code"], math: ["problem"] };

/** Practical lab under a lesson: tracing questions and code exercises for programming subjects,
 *  worked problems with new numbers for math-style subjects. The answer key stays on the server. */
export default function Lab({ sectionId, kind }) {
  useLang();
  const [item, setItem] = useState(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const [solution, setSolution] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [showHint, setShowHint] = useState(false);
  const seen = useRef([]);
  // First-time guide to the lab, shown once per device.
  const [showTour, setShowTour] = useState(() => { try { return localStorage.getItem("mo3ed.tour.lab") !== "1"; } catch { return true; } });
  const closeTour = () => { try { localStorage.setItem("mo3ed.tour.lab", "1"); } catch { /* shows again next time */ } setShowTour(false); };
  if (!TYPES[kind]) return null;

  async function start(type) {
    setBusy("new"); setErr(""); setItem(null); setResult(null); setSolution(null); setShowHint(false);
    try {
      const it = await api.labNew(sectionId, type, seen.current.slice(-5));
      seen.current.push(it.question || it.task || it.problem || "");
      setItem(it); setAnswer(it.starter || "");
    } catch (e) { setErr(e?.message === "lab_none" ? t(`lab.none_${type}`) : errorText(e)); }
    setBusy("");
  }
  async function check(e) {
    e.preventDefault();
    if (!answer.trim()) return;
    setBusy("check"); setErr(""); setShowHint(false);
    try {
      const r = await api.labCheck(item.id, answer);
      setResult(r);
      if (r.correct && r.solution) setSolution(r.solution);
    } catch (e2) { setErr(errorText(e2)); }
    setBusy("");
  }
  async function reveal() {
    setBusy("reveal");
    try { setSolution(await api.labReveal(item.id)); } catch (e) { setErr(errorText(e)); }
    setBusy("");
  }

  const notes = new Map((result?.line_notes ?? []).map((n) => [n.line, n.note]));
  return (
    <section className="card lab" aria-labelledby="lab-h">
      <h2 id="lab-h" className="card-title">🧪 {t(`lab.title_${kind}`)}</h2>
      <p className="muted">{t(`lab.lead_${kind}`)}</p>
      {showTour && (
        <aside className="lesson-tour" role="note" aria-labelledby="lab-tour-h">
          <h3 id="lab-tour-h">💡 {t("labtour.title")}</h3>
          <ol>
            {kind === "code" ? <>
              <li><strong>{t("labtour.trace")}</strong> {t("labtour.trace_d")}</li>
              <li><strong>{t("labtour.code")}</strong> {t("labtour.code_d")}</li>
            </> : <li><strong>{t("labtour.problem")}</strong> {t("labtour.problem_d")}</li>}
            <li><strong>{t("labtour.check")}</strong> {t("labtour.check_d")}</li>
            <li><strong>{t("labtour.stuck")}</strong> {t("labtour.stuck_d")}</li>
          </ol>
          <button className="primary" onClick={closeTour}>{t("tour.ok")}</button>
        </aside>
      )}
      <div className="lab-start">
        {TYPES[kind].map((type) => (
          <button key={type} className={item?.type === type ? "primary" : "ghost"} onClick={() => start(type)} disabled={!!busy}>
            {t(`lab.new_${type}`)}</button>
        ))}
      </div>
      {busy === "new" && <p className="muted" role="status">{t("lab.making")}</p>}
      {err && <p className="err" role="alert">{err}</p>}

      {item && (
        <form className="lab-item" onSubmit={check}>
          {item.type === "trace" && <>
            {item.prompt && <p dir="auto">{item.prompt}</p>}
            {item.code && <pre className="board-code" dir="ltr"><code>{item.code}</code></pre>}
            <label htmlFor="lab-a" className="board-h lab-q" dir="auto">{item.question}</label>
            <textarea id="lab-a" className="mono" rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} dir="ltr" spellCheck={false} placeholder={t("lab.trace_ph")} />
          </>}
          {item.type === "code" && <>
            <p className="lab-q board-h" dir="auto">{item.task}</p>
            {item.examples?.length > 0 && (
              <table className="data-table lab-ex" dir="ltr"><thead><tr><th scope="col">input</th><th scope="col">output</th></tr></thead>
                <tbody>{item.examples.map((x, i) => <tr key={i}><td><code>{x.input}</code></td><td><code>{x.output}</code></td></tr>)}</tbody></table>
            )}
            <label htmlFor="lab-a" className="sr">{t("lab.your_code")}</label>
            <CodeBox id="lab-a" value={answer} onChange={setAnswer} notes={notes} lang={item.language} />
          </>}
          {item.type === "problem" && <>
            <p className="lab-q board-h" dir="auto">{item.problem}</p>
            {item.given?.length > 0 && <><strong>{t("lab.given")}</strong><ul>{item.given.map((g, i) => <li key={i} dir="auto">{g}</li>)}</ul></>}
            {item.required && <p><strong>{t("lab.required")}</strong> <span dir="auto">{item.required}</span></p>}
            <label htmlFor="lab-a" className="sr">{t("lab.your_steps")}</label>
            <textarea id="lab-a" rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} dir="auto" placeholder={t("lab.problem_ph")} />
          </>}
          {item.page && <span className="source-tag">📖 {t("lesson.source", { page: item.page })}</span>}

          <div className="admin-actions">
            {!result?.correct && <button className="primary" disabled={!answer.trim() || !!busy}>{busy === "check" ? t("lab.checking") : t("lab.check")}</button>}
            {result && !result.correct && result.hint && <button type="button" className="ghost" onClick={() => setShowHint(true)}>💡 {t("lab.hint")}</button>}
            {result && !result.correct && !solution && <button type="button" className="link" onClick={reveal} disabled={!!busy}>{t("lab.reveal")}</button>}
          </div>

          {result && (
            <div className={`lab-result ${result.correct ? "ok-box" : "bad-box"}`} role="status">
              <p><strong>{result.correct ? t("lab.right") : t("lab.not_yet")}</strong> {result.feedback}</p>
              {result.line_notes?.length > 0 && <ul className="line-notes">{result.line_notes.map((n, i) => <li key={i}><span className="ln">{t("lab.line", { n: n.line })}</span> <span dir="auto">{n.note}</span></li>)}</ul>}
              {result.step_notes?.length > 0 && <ul className="line-notes">{result.step_notes.map((n, i) => <li key={i}><span className={n.ok ? "ok" : "err"}>{n.ok ? "✓" : "✕"}</span> <strong dir="auto">{n.step}</strong> <span dir="auto">{n.note}</span></li>)}</ul>}
              {showHint && result.hint && <p dir="auto">💡 {result.hint}</p>}
            </div>
          )}
          {solution && <Solution type={item.type} s={solution} />}
        </form>
      )}
    </section>
  );
}

function Solution({ type, s }) {
  return (
    <div className="lab-solution">
      <h3>{t("lab.solution")}</h3>
      {type === "trace" && <>
        <p><strong>{t("lab.answer")}</strong> <code dir="ltr">{s.answer}</code></p>
        {s.explain && <p dir="auto">{s.explain}</p>}
        {s.viz && <Viz viz={s.viz} />}
      </>}
      {type === "code" && <>
        {s.solution && <pre className="board-code" dir="ltr"><code>{s.solution}</code></pre>}
        {s.rubric?.length > 0 && <ul>{s.rubric.map((r, i) => <li key={i} dir="auto">{r}</li>)}</ul>}
        <p className="muted small-text">{t("lab.many_ways")}</p>
      </>}
      {type === "problem" && <>
        <ol>{(s.steps ?? []).map((x, i) => <li key={i}><strong dir="auto">{x.title}</strong> <span dir="auto">{x.work}</span> {x.result && <b dir="auto">= {x.result}</b>}</li>)}</ol>
        <p><strong>{t("lab.answer")}</strong> <span dir="auto">{s.answer}</span></p>
      </>}
    </div>
  );
}

/** A plain code box with line numbers; Tab indents. Lines with review notes are marked. */
function CodeBox({ id, value, onChange, notes, lang }) {
  const lines = Math.max(8, value.split("\n").length);
  const gutter = useRef(null);
  const onKey = (e) => {
    if (e.key !== "Tab" || e.shiftKey) return;   // Shift+Tab still leaves the box (keyboard users)
    e.preventDefault();
    const el = e.target, a = el.selectionStart, b = el.selectionEnd;
    onChange(value.slice(0, a) + "  " + value.slice(b));
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 2; });
  };
  return (
    <div className="codebox" dir="ltr">
      <div className="codebox-gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => <span key={i} className={notes.has(i + 1) ? "noted" : ""}>{i + 1}</span>)}
      </div>
      <textarea id={id} className="mono" rows={lines} value={value} spellCheck={false} autoCapitalize="off" autoCorrect="off"
        onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.target.scrollTop; }}
        aria-describedby={`${id}-lang`} />
      <span id={`${id}-lang`} className="codebox-lang">{lang || "code"} · {t("lab.tab_hint")}</span>
    </div>
  );
}
