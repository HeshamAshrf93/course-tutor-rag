import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";

const SUITES = ["grader", "fraud", "lesson", "labgen", "assistant", "coach", "summary", "memory", "slide", "english"];
const pct = (v) => `${Math.round(v * 100)}%`;
const fmt = (k, v) => (v === undefined || v === null ? "—" : /_rate$/.test(k) || k.endsWith("_accuracy") || k === "viz_when_needed" ? pct(v) : String(v));

/** AI quality: run each agent on fixed cases with known answers and compare with the quality gates. */
export default function Evals() {
  useLang();
  const [runs, setRuns] = useState(null);
  const [gates, setGates] = useState({});
  const [active, setActive] = useState({});        // suite -> running run
  const [open, setOpen] = useState(null);          // run id whose results are shown
  const [results, setResults] = useState([]);
  const [err, setErr] = useState("");
  const [paid, setPaid] = useState(null);          // { key, on } of the paid model
  const [trial, setTrial] = useState(false);       // run the tests on the paid model only
  const stop = useRef(false);
  const load = () => api.evals("runs").then((r) => { setRuns(r.runs); setGates(r.gates ?? {}); setPaid(r.paid ?? null); }).catch((e) => { setRuns([]); setErr(errorText(e)); });
  useEffect(() => { load(); return () => { stop.current = true; }; }, []);

  async function run(suite) {
    setErr("");
    try {
      let { run: r } = await api.evals("start", { suite, trial });
      setActive((a) => ({ ...a, [suite]: r }));
      let waits = 0;
      while (r.status === "running" && !stop.current) {
        const res = await api.evals("step", { run_id: r.id, last_try: waits >= 4 });
        r = res.run;
        // The free models are busy: wait for their minute limit to reset, then try the same case again.
        waits = res.wait ? waits + 1 : 0;
        if (res.wait) await new Promise((ok) => setTimeout(ok, res.wait * 1000));
        setActive((a) => ({ ...a, [suite]: r }));
      }
    } catch (e) { setErr(errorText(e)); }
    setActive((a) => { const n = { ...a }; delete n[suite]; return n; });
    load();
  }
  const busy = Object.keys(active).length > 0;
  async function runAll() { for (const s of SUITES) { if (stop.current) break; await run(s); } }
  async function show(id) {
    if (open === id) { setOpen(null); return; }
    setOpen(id); setResults([]);
    try { setResults((await api.evals("results", { run_id: id })).results); } catch (e) { setErr(errorText(e)); }
  }

  const mine = (s) => runs?.filter((r) => r.suite === s && r.status === "done" && (r.engine === "trial") === trial) ?? [];
  const latest = (s) => mine(s)[0];
  const previous = (s) => mine(s)[1];

  return (
    <section className="card evals" id="evals" aria-labelledby="ev-h">
      <h2 id="ev-h" className="card-title"><Icon name="target" /> {t("ev.title")}</h2>
      <p className="muted small-text">{t("ev.lead")}</p>
      <p><button className="primary" onClick={runAll} disabled={busy}>{t("ev.run_all")}</button> <span className="muted small-text">{t("ev.one_at_a_time")}</span></p>
      {paid && <p className="muted small-text">{t(paid.on ? "ev.paid_on" : paid.key ? "ev.paid_ready" : "ev.paid_none")}</p>}
      {paid?.key && <label className="check-line"><input type="checkbox" checked={trial} disabled={busy} onChange={(e) => { setTrial(e.target.checked); setOpen(null); }} /> {t("ev.trial")}</label>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="ev-grid">
        {SUITES.map((s) => {
          const r = latest(s), prev = previous(s), a = active[s];
          return (
            <article key={s} className={`ev-card ${r ? (r.passed ? "ev-pass" : "ev-fail") : ""}`}>
              <h3>{t(`ev.s.${s}`)}</h3>
              <p className="muted small-text">{t(`ev.d.${s}`)}</p>
              {r ? (
                <>
                  <p className="ev-verdict">{r.passed ? `✓ ${t("ev.passed")}` : `✕ ${t("ev.failed")}`} <span className="muted small-text">{formatDate(r.created_at)}</span></p>
                  {r.metrics?.errors > 0 && <p className="err small-text">{t("ev.errors", { n: r.metrics.errors })}</p>}
                  <ul className="ev-metrics">
                    {(gates[s] ?? []).map(([k, op, v]) => {
                      const val = r.metrics?.[k], ok = op === "<=" ? val <= v : val >= v, was = prev?.metrics?.[k];
                      return <li key={k} className={ok ? "ok" : "err"}><span>{t(`ev.m.${k}`)}</span> <b>{fmt(k, val)}</b>
                        <span className="muted small-text"> ({op === "<=" ? t("ev.max") : t("ev.min")} {fmt(k, v)}{was !== undefined && was !== val ? ` · ${t("ev.was")} ${fmt(k, was)}` : ""})</span></li>;
                    })}
                  </ul>
                  <button className="link small-text" onClick={() => show(r.id)} aria-expanded={open === r.id}>{open === r.id ? t("ev.hide") : t("ev.details", { n: r.metrics?.cases ?? r.total })}</button>
                </>
              ) : <p className="muted small-text">{t("ev.never")}</p>}
              {a ? (
                <div className="ev-progress" role="status">
                  <div className="progress" role="progressbar" aria-label={t(`ev.s.${s}`)} aria-valuemin={0} aria-valuemax={a.total} aria-valuenow={a.done}><span style={{ width: `${a.total ? (a.done / a.total) * 100 : 0}%` }} /></div>
                  <span className="small-text">{a.done} / {a.total}</span>
                </div>
              ) : <button className="primary small" onClick={() => run(s)} disabled={busy}>{t("ev.run")}</button>}
            </article>
          );
        })}
      </div>
      {open && (
        <div className="ev-results">
          <h3>{t("ev.cases")}</h3>
          {results.length === 0 ? <p className="muted">{t("loading")}</p> : (
            <ul>{[...results].sort((x, y) => Number(x.pass) - Number(y.pass)).map((r) => (
              <li key={r.idx} className={r.pass ? "ok" : "err"}>
                <details>
                  <summary><b>{r.pass ? "✓" : "✕"}</b> <code>{r.case_id}</code> {caseLine(r.detail)}</summary>
                  <pre className="ev-json" dir="ltr">{JSON.stringify(r.detail, null, 1)}</pre>
                </details>
              </li>))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function caseLine(d = {}) {
  if ("mode" in d && d.why && Array.isArray(d.problems)) return <span className="small-text">{d.why}{d.problems.length ? ` · ${d.problems.join(" · ")}` : ""}</span>;
  if (d.error) return <span className="err">{d.error}</span>;
  if ("expect" in d) return <span className="small-text">{t("ev.l.grader", { expect: d.expect ? t("ev.right") : t("ev.wrong"), got: d.got ? t("ev.right") : t("ev.wrong") })}{d.leak ? ` · ${t("ev.leak")}` : ""}</span>;
  if ("label" in d) return <span className="small-text">{d.label} · {d.score}/100 · {(d.codes ?? []).join(", ")}</span>;
  if ("mode" in d) return <span className="small-text">{d.mode === "fallback" ? t("ev.fallback") : (d.problems ?? []).join("، ")}</span>;
  if ("coverage" in d) return <span className="small-text">{d.grounded ? "" : `${t("ev.ungrounded")} `}{t("ev.coverage", { n: d.coverage })}{d.egyptian ? "" : ` · ${t("ev.not_egyptian")}`}{d.terms_correct === false ? ` · ${t("ev.bad_terms")}` : ""}</span>;
  if ("grounded" in d) return <span className="small-text">{d.grounded ? "" : `${t("ev.ungrounded")} `}{d.check_correct ? "" : t("ev.bad_check")}</span>;
  if ("key_correct" in d) return <span className="small-text" dir="auto">{d.issue}</span>;
  if ("problems" in d) return <span className="small-text">{(d.problems ?? []).join("، ")}</span>;
  return null;
}
