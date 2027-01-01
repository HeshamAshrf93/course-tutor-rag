import { bidi } from "../lib/bidi.js";
import { useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

/** Revision summary of each lecture: built part by part the first time (and saved), then opens instantly. */
export default function Summary({ docs }) {
  useLang();
  const [openId, setOpenId] = useState(null);
  const [data, setData] = useState({});     // documentId → { parts, total, done }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!docs?.length) return null;

  async function build(id) {
    setOpenId(id); setErr("");
    if (data[id]?.done) return;
    setBusy(true);
    try {
      let r = await api.summary(id, true);
      setData((d) => ({ ...d, [id]: r }));
      while (!r.done) {   // one part per call, so the free model keeps up
        const before = r.parts.length;
        r = await api.summary(id, true);
        setData((d) => ({ ...d, [id]: r }));
        if (r.parts.length <= before) break;   // no progress: stop instead of calling forever
      }
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  }

  const cur = openId && data[openId];
  return (
    <section className="card summary" aria-labelledby="sum-h">
      <h2 id="sum-h">🗒 {t("sum.title")}</h2>
      <p className="muted">{t("sum.lead")}</p>
      <ul className="lecture-list">
        {docs.map((d) => (
          <li key={d.id} className="lecture">
            <span className="lecture-open"><strong dir="auto">{d.title}</strong></span>
            <button className={openId === d.id ? "primary small" : "ghost small"} disabled={busy} onClick={() => build(d.id)}>
              {openId === d.id && busy ? t("sum.making") : t("sum.open")}</button>
          </li>
        ))}
      </ul>
      {cur && (
        <div className="sum-body">
          {!cur.done && <p className="muted" role="status">{t("sum.progress", { n: cur.parts.length, total: cur.total })}
            <progress max={cur.total} value={cur.parts.length} aria-hidden="true" /></p>}
          {cur.parts.map((p, i) => (
            <article key={i} className="sum-part">
              <h3 dir="auto">{p.title} <span className="source-tag small">📖 {t("sum.pages", { from: p.page_from, to: p.page_to })}</span></h3>
              <ul>{p.points.map((x, j) => <li key={j} dir="auto">{bidi(x)}</li>)}</ul>
              {p.terms?.length > 0 && <dl className="sum-terms">{p.terms.map((x, j) => <div key={j}><dt dir="auto">{x.term}</dt><dd dir="auto">{bidi(x.meaning)}</dd></div>)}</dl>}
              {p.exam?.length > 0 && <p className="sum-exam"><strong>🎯 {t("sum.exam")}</strong> {p.exam.map((x, j) => <span key={j} dir="auto">{bidi(x)}{j < p.exam.length - 1 ? " · " : ""}</span>)}</p>}
            </article>
          ))}
          {cur.done && <button className="ghost small" onClick={() => window.print()}>🖨 {t("sum.print")}</button>}
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
