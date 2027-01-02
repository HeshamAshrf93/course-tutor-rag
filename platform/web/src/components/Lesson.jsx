import { bidi } from "../lib/bidi.js";
import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { getLang, t, useLang } from "../lib/i18n.js";
import { voice } from "../lib/voice.js";
import { speech } from "../lib/speech.js";
import Avatar from "./Avatar.jsx";
import Lab from "./Lab.jsx";
import Viz from "./Viz.jsx";
import Slide, { SlideHelp } from "./Slide.jsx";

/** Consecutive parts of the same chapter (books with a table of contents) are grouped in the part picker. */
function groupByChapter(sections) {
  const groups = [];
  sections.forEach((s, i) => {
    const last = groups[groups.length - 1];
    if (last && last.chapter === (s.chapter ?? null)) last.items.push({ s, i });
    else groups.push({ key: `${i}`, chapter: s.chapter ?? null, items: [{ s, i }] });
  });
  return groups;
}

import { bg } from "../lib/bgupload.js";

/** The same step in English, on request. Saved on the server, so opening it again is free and instant. */
function StepEnglish({ sectionId, step, saved }) {
  useLang();
  const [en, setEn] = useState(saved ?? null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function press() {
    if (open) { setOpen(false); return; }
    setErr("");
    if (en) { setOpen(true); return; }
    setBusy(true);
    try { setEn(await api.stepEnglish(sectionId, step)); setOpen(true); }
    catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  }
  return (
    <div className="step-en">
      <button className="ghost small" disabled={busy} aria-expanded={open} onClick={press}>🔤 {t(open ? "lesson.en_hide" : "lesson.en_say")}</button>
      <div aria-live="polite">
        {busy && <p className="muted small-text">{t("lesson.en_busy")}</p>}
        {err && <p className="err">{err}</p>}
        {open && en && (
          <div className="step-en-text" dir="ltr" lang="en" role="group" aria-label={t("lesson.en_title")}>
            <p>{en.say}</p>
            {en.example && <p><strong>Example:</strong> {en.example}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

// dir="auto" goes by the first letter, which flips Arabic sentences that open with an English term.
const dirOf = (text) => (/[\u0600-\u06FF]/.test(text) ? "rtl" : "ltr");

export default function Lesson({ documentId, startSection = 0, onBack, onUnlock }) {
  useLang();
  const [sections, setSections] = useState(null);
  const [sIdx, setSIdx] = useState(startSection);
  const [bgJob, setBgJob] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState("steps");   // predict | steps | check | explain | done
  const [predicted, setPredicted] = useState(null);
  const [hints, setHints] = useState(0);
  const [explainText, setExplainText] = useState("");
  const [explainRes, setExplainRes] = useState(null);   // null | "busy" | feedback | {error}
  const [picked, setPicked] = useState(null);
  const [muted, setMuted] = useState(voice.muted);
  // English help (the lecture's sentence, its meaning, hard words): on by default, remembered on this device.
  const [english, setEnglish] = useState(() => { try { return localStorage.getItem("mo3ed.english") !== "0"; } catch { return true; } });
  const toggleEnglish = () => { const on = !english; try { localStorage.setItem("mo3ed.english", on ? "1" : "0"); } catch { /* this visit only */ } setEnglish(on); };
  const [reported, setReported] = useState(false);
  const stage = useRef(null);
  // First-lesson guide: explains the 4 stages once, then never again on this device.
  const [showTour, setShowTour] = useState(() => { try { return localStorage.getItem("mo3ed.tour.lesson") !== "1"; } catch { return true; } });
  const closeTour = () => { try { localStorage.setItem("mo3ed.tour.lesson", "1"); } catch { /* shows again next time */ } setShowTour(false); stage.current?.focus(); };
  const [kind, setKind] = useState(null);
  const [slides, setSlides] = useState(false);      // the slide tools are available
  const [slideOpen, setSlideOpen] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const [englishStep, setEnglishStep] = useState(false);   // "say it in English" is available
  useEffect(() => { api.englishReady().then(setEnglishStep).catch(() => {}); }, []);
  useEffect(() => { api.slideReady().then(setSlides).catch(() => {}); }, []);
  useEffect(() => {
    api.document(documentId).then((d) => { setPageCount(d?.page_count ?? 0); return d; }).then((d) => (d?.subject_id ? api.subject(d.subject_id) : null)).then((s) => setKind(s?.kind ?? null)).catch(() => {});
  }, [documentId]);

  useEffect(() => {
    api.sections(documentId).then(setSections).catch(() => setError(errorText("upstream")));
    // A book still being read in the background: pick up the new parts when it finishes.
    let wasRunning = false;
    const off = bg.subscribe((jobs) => {
      const j = [...jobs.values()].find((x) => x.docId === documentId);
      setBgJob(j ? { done: j.state !== "reading", n: j.n, total: j.total, error: j.state === "error" } : null);
      if (j && j.state === "reading") wasRunning = true;
      if (j && j.state !== "reading" && wasRunning) { wasRunning = false; api.sections(documentId).then(setSections).catch(() => {}); }
    });
    return () => { off(); voice.stop(); };
  }, [documentId]);

  const section = sections?.[sIdx];

  async function loadLesson() {
    if (!section) return;
    setLesson(null); setError(""); setLocked(false); setStep(0); setPhase("steps"); setPicked(null); setReported(false);
    setPredicted(null); setHints(0); setExplainText(""); setExplainRes(null);
    try {
      const l = await api.lesson(section.id);
      setLesson(l);
      if (l.title) setSections((all) => all.map((s) => (s.id === section.id ? { ...s, title: l.title } : s)));
      if (l.check && !l._readOnly) setPhase("predict");
      voice.play("lessonStart");
      stage.current?.focus();
    } catch (e) { setError(errorText(e)); setLocked(e?.message === "payment_required" || e?.message === "upgrade_required"); }
  }
  useEffect(() => { loadLesson(); }, [section?.id]);

  // One reminder before the lesson: the newest mistake still open in this subject. Ready-made text, no AI call.
  const [hint, setHint] = useState(null);
  useEffect(() => {
    let stale = false;
    setHint(null);
    if (section) api.lessonHint(section.id).then((h) => !stale && setHint(h)).catch(() => {});
    return () => { stale = true; };
  }, [section?.id]);

  const steps = lesson?.steps ?? [];
  const cur = steps[step];

  // Read each step aloud as it opens: the explanation, the example, then the code line by line.
  const [reading, setReading] = useState(null);   // null | "say" | "example" | "line:<i>"
  const [hasVoice, setHasVoice] = useState(speech.available());
  useEffect(() => speech.onVoices(() => setHasVoice(speech.available())), []);
  function readStep() {
    if (!cur) return;
    const parts = [{ key: "say", text: cur.say }];
    if (english && cur.en) parts.push({ key: "en", text: cur.en.ar });
    if (cur.example) parts.push({ key: "example", text: cur.example });
    (cur.code_lines ?? []).forEach((l, i) => l.explain && parts.push({ key: `line:${i}`, text: l.explain }));
    // Before read(): a browser that blocks sound until the first click fails at once, and that must win.
    setReading("say");
    if (!voice.read(parts, { onPart: setReading, onEnd: () => setReading(null) })) setReading(null);
  }
  function stopReading() { speech.stop(); setReading(null); }
  useEffect(() => {
    if (phase === "steps" && cur && !muted && hasVoice) readStep();
    return () => { if (phase === "steps") stopReading(); };
  }, [phase, step, lesson, muted, hasVoice]);

  function next() {
    if (phase === "steps" && step < steps.length - 1) {
      setStep(step + 1);
    } else if (phase === "steps") {
      if (lesson.check) { setPhase("check"); voice.play("beforeCheck"); } else finish();
    } else if (phase === "check" && picked !== null) setPhase("explain");
  }
  function predict(i) {
    setPredicted(i);
    api.recordLearning(section.id, i === lesson.check.answer_index ? "predict_right" : "predict_wrong");
    setTimeout(() => setPhase((p) => (p === "predict" ? "steps" : p)), 1500);
  }
  async function sendExplain(e) {
    e.preventDefault();
    if (explainText.trim().length < 15) return;
    setExplainRes("busy");
    try { setExplainRes((await api.explainBack(section.id, explainText.trim())).feedback); }
    catch (err) { setExplainRes({ error: errorText(err) }); }
  }
  function prev() {
    if (phase === "explain") { setPhase("check"); return; }
    if (phase === "check") { setPhase("steps"); return; }
    if (step > 0) setStep(step - 1);
  }
  function finish() { setPhase("done"); voice.play("lessonEnd"); api.recordLearning(section.id, "lesson_done"); }
  function choose(i) {
    if (picked !== null) return;
    setPicked(i);
    voice.play(i === lesson.check.answer_index ? "correct" : "wrong");
    api.recordAnswer(section.id, "check", i, lesson.check);
  }
  function onKey(e) {
    if (e.target.closest("textarea,input,select") || phase === "predict" || phase === "explain") return;
    const forward = getLang() === "ar" ? "ArrowLeft" : "ArrowRight";
    const back = getLang() === "ar" ? "ArrowRight" : "ArrowLeft";
    if (e.key === forward) { e.preventDefault(); next(); }
    if (e.key === back) { e.preventDefault(); prev(); }
  }

  if (!sections) return <main className="wide" id="main"><p className="muted">{error || t("loading")}</p></main>;
  const progress = steps.length ? Math.round(((phase === "steps" ? step + 1 : steps.length) / steps.length) * 100) : 0;

  return (
    <main className="wide lesson" onKeyDown={onKey} id="main" tabIndex={-1}>
      {bgJob && !bgJob.done && <p className="banner ok" role="status">📚 {t("up.bg_reading", { n: bgJob.n, total: bgJob.total })}</p>}
      {bgJob?.error && <p className="banner warn" role="alert">{t("up.bg_failed")}</p>}
      <h1 className="sr">{t("lesson.part")} {sIdx + 1} / {sections.length}</h1>
      <div className="lesson-bar">
        <button className="ghost" onClick={onBack}>‹ {t("lesson.back")}</button>
        <label className="inline select-wrap">
          <span className="sr">{t("lesson.part")}</span>
          <select value={sIdx} onChange={(e) => setSIdx(Number(e.target.value))}>
            {groupByChapter(sections).map((g) => {
              const opts = g.items.map(({ s, i }) => (
                <option key={s.id} value={i}>
                  {t(s.title ? "lesson.part_named" : "lesson.part_opt", { title: s.title, n: i + 1, pages: s.page_to !== s.page_from ? `${s.page_from}–${s.page_to}` : s.page_from })}
                </option>
              ));
              return g.chapter ? <optgroup key={g.key} label={g.chapter}>{opts}</optgroup> : opts;
            })}
          </select>
        </label>
        <button className="toggle" role="switch" aria-checked={!muted} onClick={() => { voice.setMuted(!muted); setMuted(!muted); }}>
          <span className="toggle-track"><span className="toggle-dot" /></span>
          {muted ? t("lesson.sound_off") : t("lesson.sound_on")}
        </button>
        {steps.some((s) => s.en || s.terms?.length) && (
          <button className="toggle" role="switch" aria-checked={english} onClick={toggleEnglish}>
            <span className="toggle-track"><span className="toggle-dot" /></span>
            {t("lesson.english_help")}
          </button>
        )}
        {slides && !lesson?._readOnly && <button className="ghost" aria-expanded={slideOpen} onClick={() => setSlideOpen(!slideOpen)}>🖼 {t(slideOpen ? "slide.close" : "slide.open")}</button>}
      </div>

      {lesson?._readOnly && (
        <p className="banner warn">📖 {t("lesson.read_only")} <button className="primary small" onClick={onUnlock ?? onBack}>{t("lesson.unlock")}</button></p>
      )}
      {lesson && !lesson._readOnly && showTour && (
        <aside className="lesson-tour" role="note" aria-labelledby="tour-h">
          <h2 id="tour-h">👋 {t("tour.title")}</h2>
          <ol>
            <li><strong>{t("tour.s1")}</strong> {t("tour.s1_d")}</li>
            <li><strong>{t("tour.s2")}</strong> {t("tour.s2_d")}</li>
            <li><strong>{t("tour.s3")}</strong> {t("tour.s3_d")}</li>
            <li><strong>{t("tour.s4")}</strong> {t("tour.s4_d")}</li>
          </ol>
          <p className="muted">{t("tour.more")}</p>
          <button className="primary" onClick={closeTour}>{t("tour.ok")}</button>
        </aside>
      )}
      {hint && lesson && !lesson._readOnly && (phase === "predict" || (phase === "steps" && step === 0)) && (
        <p className="mem-hint" role="note">🧠 {t("mem.hint")} <bdi>{bidi(hint.question)}</bdi> {t("mem.hint_picked")} «<bdi>{bidi(hint.picked)}</bdi>»، {t("mem.hint_right")} «<bdi>{bidi(hint.right_answer)}</bdi>». <a href="#/memory">{t("mem.see")}</a></p>
      )}
      {slideOpen && slides && <Slide key={documentId} documentId={documentId} pageCount={pageCount} page={(phase === "steps" && cur?.page) || section?.page_from} />}
      <section className="stage" ref={stage} tabIndex={-1} aria-label={t("lesson.nav")}>
        <div className="board-frame">
          <div className="board" aria-live="polite">
            {!lesson && !error && <p className="board-loading">{t("lesson.preparing")}</p>}
            {error && (
              <div role="alert">
                <p>{error}</p>
                {locked
                  ? <button className="primary" onClick={onUnlock ?? onBack}>{t("lesson.unlock")}</button>
                  : <button className="primary" onClick={loadLesson}>{t("lesson.retry")}</button>}
              </div>
            )}
            {lesson && phase === "predict" && (
              <>
              <ol className="lesson-flow" aria-label={t("lesson.flow_label")}>
                <li className="now" aria-current="step">{t("lesson.flow1")}</li><li>{t("lesson.flow2")}</li><li>{t("lesson.flow3")}</li><li>{t("lesson.flow4")}</li>
              </ol>
              <p className="predict-tag">{t("lesson.predict_tag")} <button className="link" onClick={() => setPhase("steps")}>{t("lesson.skip_to_explain")}</button></p>
              <fieldset className="check predict">
                <legend className="board-h">🤔 {t("lesson.predict_title")}</legend>
                <p className="muted">{t("lesson.predict_lead")}</p>
                <p className="board-h" dir="auto">{bidi(lesson.check.question)}</p>
                {lesson.check.options.map((o, i) => (
                  <button key={i} className={`opt ${predicted === i ? "chosen" : ""}`} aria-pressed={predicted === i} disabled={predicted !== null} onClick={() => predict(i)} dir="auto">
                    <span className="radio" aria-hidden="true" />{bidi(o)}
                  </button>
                ))}
                {predicted !== null && <p className="ok" role="status">{t("lesson.predict_after")}</p>}
                {predicted === null && <p className="muted small-text skip-ok">{t("lesson.skip_ok")}</p>}
                <button className="primary start-explain" onClick={() => setPhase("steps")}>{t("lesson.start_explain")}</button>
              </fieldset>
              </>
            )}
            {lesson && phase === "steps" && cur && (
              <>
                <h2 className="board-h" dir="auto">{bidi(cur.board.heading)}</h2>
                {/* The tutor's words on the board itself, so the explanation is readable without sound or the side bubble. */}
                <p className={`board-say ${reading === "say" ? "reading" : ""}`} dir={dirOf(cur.say)}>{bidi(cur.say)}</p>
                {hasVoice
                  ? <button className="ghost small read-btn" onClick={() => { if (reading) { stopReading(); return; } if (muted) { voice.setMuted(false); setMuted(false); } else readStep(); }}>{reading ? `⏹ ${t("lesson.read_stop")}` : `🔊 ${t("lesson.read")}`}</button>
                  : <p className="muted small-text">🔇 {t("lesson.no_voice")}</p>}
                {(cur.say_en || (englishStep && !lesson._readOnly)) && <StepEnglish key={`en:${section.id}:${step}`} sectionId={section.id} step={step} saved={cur.say_en} />}
                {english && cur.en && (
                  <figure className={`lecture-line ${reading === "en" ? "reading" : ""}`}>
                    <figcaption>📄 {t("lesson.lecture_line")}</figcaption>
                    <blockquote dir="ltr" lang="en">{cur.en.text}</blockquote>
                    <p dir={dirOf(cur.en.ar)}><strong>{t("lesson.means")}</strong> {bidi(cur.en.ar)}</p>
                  </figure>
                )}
                {english && cur.terms?.length > 0 && (
                  <dl className="lecture-terms" aria-label={t("lesson.terms")}>
                    {cur.terms.map((x) => <div key={x.en}><dt dir="ltr" lang="en">{x.en}</dt><dd dir={dirOf(x.ar)}>{x.ar}</dd></div>)}
                  </dl>
                )}
                <ul className="board-points">{cur.board.points.map((p, i) => <li key={i}>{bidi(p)}</li>)}</ul>
                {cur.example && <div className={`board-example ${reading === "example" ? "reading" : ""}`}><strong>💡 {t("lesson.example")}</strong><p dir={dirOf(cur.example)}>{bidi(cur.example)}</p></div>}
                {cur.code_lines
                  ? <><h3 className="mini-h">⌨️ {t("lesson.code_lines")}</h3>
                      <ol className="code-lines">{cur.code_lines.map((l, i) => (
                        <li key={i} className={reading === `line:${i}` ? "reading" : ""}>
                          <pre dir="ltr"><code>{l.code}</code></pre>
                          {l.explain && <p dir={dirOf(l.explain)}>{bidi(l.explain)}</p>}
                        </li>))}</ol></>
                  : cur.board.code && <pre className="board-code" dir="ltr"><code>{cur.board.code}</code></pre>}
                {cur.viz && <Viz viz={cur.viz} />}
                <span className="source-tag">📖 {t("lesson.source", { page: cur.page })}</span>
                {slides && !lesson._readOnly && <SlideHelp key={`${section.id}:${step}`} documentId={documentId} page={cur.page || section.page_from} text={`${bidi(cur.board.heading)}\n${cur.say}`} start={cur.say} />}
              </>
            )}
            {lesson && phase === "check" && (
              <fieldset className="check">
                <legend className="board-h" dir="auto">{bidi(lesson.check.question)}</legend>
                {lesson.check.options.map((o, i) => {
                  // After answering: the right option turns green, every other option red; the student's pick is labelled.
                  const state = picked === null ? "" : i === lesson.check.answer_index ? "right" : "wrong";
                  return (
                    <button key={i} className={`opt ${state} ${picked === i ? "picked" : ""}`} onClick={() => choose(i)} aria-pressed={picked === i}
                      disabled={picked !== null}>
                      <span className="radio" aria-hidden="true" />{bidi(o)}
                      {picked === i && <span className="opt-mine">{t("lesson.your_pick")}</span>}
                      {state === "right" && <span className="opt-tag ok" aria-label={t("lesson.correct")}>✓</span>}
                      {state === "wrong" && <span className="opt-tag bad" aria-label={t("lesson.incorrect")}>✕</span>}
                    </button>
                  );
                })}
                {picked === null && (
                  <div className="hints" aria-live="polite">
                    {hints >= 1 && <p>💡 {t("lesson.hint1", { page: steps[0]?.page })}</p>}
                    {hints >= 2 && <p>💡 {t("lesson.hint2", { opt: lesson.check.options[(lesson.check.answer_index + 1) % lesson.check.options.length] })}</p>}
                    {hints >= 3 && <p dir="auto">💡 {t("lesson.hint3", { say: lesson.summary?.[0] || steps[0]?.say || "" })}</p>}
                    {hints < 3 && <button className="link" onClick={() => setHints(hints + 1)}>{t("lesson.hint")} ({hints + 1}/3)</button>}
                  </div>
                )}
                {picked !== null && (
                  <p className={`explain ${picked === lesson.check.answer_index ? "ok" : "err"}`} role="status">
                    💡 {picked === lesson.check.answer_index ? t("lesson.right") : t("lesson.wrong")}{bidi(lesson.check.explain)}
                  </p>
                )}
              </fieldset>
            )}
            {lesson && phase === "explain" && (
              <form className="explain-back" onSubmit={sendExplain}>
                <h2 className="board-h">✍️ {t("lesson.explain_title")}</h2>
                <p className="muted">{t("lesson.explain_lead")}</p>
                <label className="sr" htmlFor="eb">{t("lesson.explain_title")}</label>
                <textarea id="eb" rows={4} maxLength={1500} value={explainText} onChange={(e) => setExplainText(e.target.value)} placeholder={t("lesson.explain_ph")} dir="auto" disabled={explainRes === "busy"} />
                {explainRes === "busy" && <p className="muted" role="status">{t("lesson.explain_wait")}</p>}
                {explainRes?.error && <p className="err" role="alert">{explainRes.error}</p>}
                {explainRes && explainRes !== "busy" && !explainRes.error && (
                  <div className="feedback" role="status">
                    <p className="board-h">{t("lesson.explain_score", { score: explainRes.score })}</p>
                    {explainRes.good.length > 0 && <><strong>✓ {t("lesson.explain_good")}</strong><ul>{explainRes.good.map((x, i) => <li key={i}>{bidi(x)}</li>)}</ul></>}
                    {explainRes.missing.length > 0 && <><strong>↻ {t("lesson.explain_missing")}</strong><ul>{explainRes.missing.map((x, i) => <li key={i}>{bidi(x)}</li>)}</ul></>}
                    {explainRes.tip && <p dir="auto">💬 {bidi(explainRes.tip)} <span className="source-tag small">📖 {t("lesson.source", { page: explainRes.page })}</span></p>}
                  </div>
                )}
                <div className="admin-actions">
                  {!(explainRes && explainRes !== "busy" && !explainRes.error) &&
                    <button className="primary" disabled={explainText.trim().length < 15 || explainRes === "busy"}>{t("lesson.explain_send")}</button>}
                  <button type="button" className={explainRes && explainRes !== "busy" && !explainRes.error ? "primary" : "ghost"} onClick={finish}>
                    {explainRes && explainRes !== "busy" && !explainRes.error ? t("lesson.continue") : t("lesson.explain_skip")}</button>
                </div>
              </form>
            )}
            {lesson && phase === "done" && (
              <>
                <h2 className="board-h">{t("lesson.summary")}</h2>
                <ul className="board-points">{lesson.summary.map((p, i) => <li key={i}>{bidi(p)}</li>)}</ul>
                {sIdx < sections.length - 1
                  ? <button className="primary" onClick={() => setSIdx(sIdx + 1)}>{t("lesson.next_part")}</button>
                  : <p className="ok">{t("lesson.all_done")}</p>}
              </>
            )}

            {lesson && (phase === "steps" || phase === "check") && (
              <nav className="steps-nav" aria-label={t("lesson.nav")}>
                <button className="ghost" onClick={prev} disabled={phase === "steps" && step === 0}>{t("lesson.prev")}</button>
                {phase === "steps" && (
                  <div className="step-progress">
                    <span>{t("lesson.meta", { title: "", step: step + 1, total: steps.length }).replace(/^ · /, "")}</span>
                    <div className="progress"><span style={{ width: `${progress}%` }} /></div>
                  </div>
                )}
                <button className="primary" onClick={next} disabled={phase === "check" && picked === null}>
                  {phase === "check" ? t("lesson.continue") : step < steps.length - 1 ? t("lesson.next") : t("lesson.to_check")}
                </button>
                <button className="report-btn" disabled={reported} onClick={async () => {
                  await api.reportProblem(section.id, phase === "steps" ? step : null, "");
                  setReported(true);
                }}>⚑ {reported ? t("lesson.reported") : t("lesson.report")}</button>
              </nav>
            )}
          </div>
        </div>

        <div className="tutor">
          <Avatar />
          {cur && phase === "steps" && <p className="bubble">{t("lesson.on_board")}</p>}
          {phase === "check" && <p className="bubble" aria-live="polite">{t("lesson.check_intro")}</p>}
          {phase === "predict" && <p className="bubble" aria-live="polite">{t("lesson.predict_lead")}</p>}
          {phase === "explain" && <p className="bubble" aria-live="polite">{t("lesson.explain_lead")}</p>}
          {phase === "done" && <p className="bubble" aria-live="polite">{t("lesson.done_intro")}</p>}
          <p className="ai-pill">🎙 {t("lesson.ai_voice")}</p>
        </div>
      </section>

      {lesson && section && !lesson._readOnly && <Lab key={section.id} sectionId={section.id} kind={kind} />}
      {!lesson?._readOnly && <Ask documentId={documentId} sectionId={section?.id} />}
    </main>
  );
}

function Ask({ documentId, sectionId }) {
  useLang();
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

  async function send(e) {
    e.preventDefault();
    const question = q.trim();
    if (question.length < 3 || busy) return;
    setBusy(true); setQ("");
    try {
      const a = await api.ask(documentId, sectionId, question);
      if (!a.found) voice.play("notFound");
      setItems((x) => [...x, { question, a }]);
    } catch (err) {
      setItems((x) => [...x, { question, a: { found: false, answer: errorText(err), pages: [] }, error: true }]);
    } finally { setBusy(false); }
  }

  return (
    <section className="card ask" aria-labelledby="ask-h">
      <h2 id="ask-h">💬 {t("ask.title")}</h2>
      <ol className="qa" aria-live="polite">
        {items.map((it, i) => (
          <li key={i}>
            <p className="q" dir="auto"><span className="who">H</span>{it.question}</p>
            <div className="a" dir="auto">
              <img src="/img/tutor.webp" alt="" className="who-img" width="32" height="32" />
              <div>
                {it.a.found || it.error ? bidi(it.a.answer) : t("ask.not_found")}
                {it.a.found && it.a.pages.length > 0 && <span className="source-tag small">📖 {t("ask.pages", { pages: it.a.pages.join("، ") })}</span>}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <form onSubmit={send} className="ask-form">
        <label className="sr" htmlFor="ask-q">{t("ask.label")}</label>
        <input id="ask-q" maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ask.ph")} dir="auto" />
        <button className="primary" disabled={busy || q.trim().length < 3} aria-label={t("ask.send")}>{busy ? t("ask.thinking") : "➤"}</button>
      </form>
    </section>
  );
}
