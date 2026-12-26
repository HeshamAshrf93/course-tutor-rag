import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { getLang, t, useLang } from "../lib/i18n.js";

/** One number on the dashboard. With `onOpen` the whole card is a button that shows the rows behind the number. */
export function KpiCard({ label, value, icon, delta, note, onOpen, live }) {
  const body = (
    <>
      <span className="kpi-head"><span>{label}</span>{icon}</span>
      <span className="kpi-value" aria-live={live ? "polite" : undefined}>{value}</span>
      {delta != null && <span className={`delta ${delta >= 0 ? "up" : "down"}`}>{delta >= 0 ? "↑" : "↓"} {Math.abs(delta)}%</span>}
      <span className="muted small-text">{note}</span>
      {onOpen && <span className="kpi-more small-text">{t("kd.open")}</span>}
    </>
  );
  return onOpen ? <button type="button" className="kpi kpi-btn" aria-haspopup="dialog" onClick={onOpen}>{body}</button> : <div className="kpi">{body}</div>;
}

const loc = () => (getLang() === "ar" ? "ar-EG" : "en-GB");
const day = (d) => (d ? new Date(d).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" }) : "—");
const time = (d) => (d ? new Date(d).toLocaleString(loc(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const num = (v) => Number(v ?? 0).toLocaleString("en-GB");
const egp = (v) => `${num(v)} ${t("egp")}`;
const Who = ({ r }) => <><strong dir="auto">{r.name || "—"}</strong><br /><span className="muted small-text" dir="ltr">{r.email}</span></>;

const COLS = {
  payments: [["student", (r) => <Who r={r} />], ["subject", (r) => <span dir="auto">{r.subject}<br /><span className="chip">{t(`plan.${r.plan}`)}</span></span>],
    ["paid", (r) => <>{egp(r.amount)}{r.price > r.amount && <><br /><span className="muted small-text">{t("kd.instead_of", { n: num(r.price) })}</span></>}</>], ["date", (r) => day(r.at)]],
  students: [["student", (r) => <Who r={r} />], ["university", (r) => <span dir="auto">{r.university || "—"}</span>], ["lessons", (r) => num(r.lessons)],
    ["trial_ends", (r) => day(r.trial_ends)], ["state", (r) => <span className={`chip ${r.paid ? "ok" : ""}`}>{t(r.paid ? "kd.subscribed" : "kd.not_subscribed")}</span>]],
  usage: [["student", (r) => <Who r={r} />], ["lessons", (r) => num(r.lessons)], ["questions", (r) => num(r.questions)], ["cost", (r) => egp(r.cost)]],
  active: [["student", (r) => <Who r={r} />], ["university", (r) => <span dir="auto">{r.university || "—"}</span>], ["last_seen", (r) => time(r.last_seen)], ["days", (r) => t("kd.days_of_7", { n: r.days })]],
  visitors: [["day", (r) => day(`${r.day}T12:00:00`)], ["visitors", (r) => num(r.visitors)], ["signed_in", (r) => num(r.signed_in)], ["anonymous", (r) => num(r.visitors - r.signed_in)]],
};

/** The data behind a number: { key, label, value, days, facts: [[label, value]] }. */
export default function KpiDetail({ item, onClose }) {
  useLang();
  const ref = useRef(null);
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  useEffect(() => {
    let off = false;
    api.adminKpiRows(item.key, item.days).then((x) => !off && setD(x)).catch((e) => !off && setErr(errorText(e)));
    return () => { off = true; };
  }, [item.key, item.days]);
  const cols = d ? COLS[d.type] : [];
  const facts = [...(item.facts ?? []), ...(d?.type === "visitors" ? ["signed_in", "anonymous", "new", "returning"].map((k) => [t(`kd.${k}`), num(d[k])]) : [])];

  return (
    <dialog ref={ref} className="crm-panel kd" aria-labelledby="kd-h" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="crm-panel-head">
        <h3 id="kd-h">{item.label}: <bdi>{item.value}</bdi></h3>
        <button className="ghost small" onClick={() => ref.current.close()} aria-label={t("crm.close")}>✕</button>
      </div>
      <p className="muted small-text">{t(`kd.what.${item.key}`, { n: item.days })}</p>
      {facts.length > 0 && <dl className="kd-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {err ? <p className="err" role="alert">{err}</p> : !d ? <p className="muted" role="status">{t("loading")}</p> : d.rows.length === 0 ? <p className="muted">{t("kd.empty")}</p> : (
        <>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={item.label}>
            <table className="data-table">
              <thead><tr>{cols.map(([k]) => <th key={k} scope="col">{t(`kd.${k}`)}</th>)}</tr></thead>
              <tbody>{d.rows.map((r, i) => <tr key={i}>{cols.map(([k, cell]) => <td key={k}>{cell(r)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          {d.type !== "visitors" && d.total > d.rows.length && <p className="muted small-text">{t("kd.first", { n: d.rows.length, total: d.total })}</p>}
        </>
      )}
    </dialog>
  );
}
