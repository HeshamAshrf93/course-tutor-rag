import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";

/** AI fraud check next to a payment receipt or a share screenshot. It only advises; the admin decides. */
export function FraudBadge({ kind, id, fraud: initial }) {
  useLang();
  const [fraud, setFraud] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => setFraud(initial), [initial]);
  const recheck = async () => {
    setBusy(true);
    try { setFraud((await api.adminAction("admin_fraud_recheck", { kind, id })).fraud); } catch { /* keep the old one */ }
    setBusy(false);
  };
  const again = <button className="link small-text" onClick={recheck} disabled={busy}>{busy ? t("fraud.checking") : fraud ? t("fraud.recheck") : t("fraud.check_now")}</button>;
  if (!fraud) return <div className="fraud"><span className="muted small-text">{t("fraud.pending")}</span> {again}</div>;
  const reasons = fraud.reasons ?? [];
  return (
    <details className={`fraud fraud-${fraud.level}`}>
      <summary><span className="fraud-chip">{t(`fraud.${fraud.level}`)} · {fraud.score}/100</span></summary>
      {reasons.length ? <ul>{reasons.map((r, i) => <li key={i} dir="auto">{r.detail}</li>)}</ul> : <p className="small-text">{t("fraud.clean")}</p>}
      <p className="muted small-text">{t("fraud.advice")} {again}</p>
    </details>
  );
}

/** Personal discounts the admin gives to people he chooses. */
export function Discounts() {
  useLang();
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ email: "", type: "amount", amount: 100, note: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => api.adminDiscounts().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);

  async function grant(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const value = f.type === "percent" ? { percent: Number(f.amount) } : { amount: Number(f.amount) };
    try { const r = await api.adminAction("admin_discount_grant", { email: f.email.trim(), ...value, note: f.note.trim() }); setMsg({ ok: true, text: r?.waiting_signup ? t("disc.granted_waiting") : t("disc.granted") }); setF({ ...f, email: "", note: "" }); load(); }
    catch (e2) { setMsg({ ok: false, text: errorText(e2) }); }
    finally { setBusy(false); }
  }

  return (
    <section className="card" id="discounts" aria-labelledby="disc-h">
      <h2 id="disc-h" className="card-title"><Icon name="wallet" /> {t("disc.title")}</h2>
      <p className="muted small-text">{t("disc.lead")}</p>
      <form className="disc-form" onSubmit={grant}>
        <label>{t("disc.email")}<input type="email" required dir="ltr" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label>{t("disc.type")}<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, amount: e.target.value === "percent" ? 30 : 100 })}>
          <option value="amount">{t("disc.type_amount")}</option>
          <option value="percent">{t("disc.type_percent")}</option>
        </select></label>
        <label>{f.type === "percent" ? t("disc.percent") : t("disc.amount")}<input type="number" required min={1} max={f.type === "percent" ? 100 : 100000} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
        <label>{t("disc.note")}<input maxLength={200} value={f.note} placeholder={t("disc.note_ph")} onChange={(e) => setF({ ...f, note: e.target.value })} dir="auto" /></label>
        <button className="primary" disabled={busy}>{t("disc.give")}</button>
      </form>
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "ok" : "err"}>{msg.text}</p>}
      {rows === null ? <p className="muted">{t("loading")}</p> : rows.length === 0 ? <p className="muted">{t("disc.none")}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("disc.title")}>
          <table className="data-table">
            <thead><tr><th>{t("disc.student")}</th><th>{t("disc.amount")}</th><th>{t("disc.kind")}</th><th>{t("disc.status")}</th><th>{t("disc.date")}</th><th /></tr></thead>
            <tbody>{rows.map((d) => (
              <tr key={d.id}>
                <td dir="auto">{d.student?.full_name || "—"}<br /><span className="muted small-text" dir="ltr">{d.email}</span></td>
                <td>{d.kind === "percent" ? t("disc.pct_every", { n: d.amount }) : `${d.amount} ${t("egp")}`}</td>
                <td>{t(`disc.k.${d.kind}`)}{d.note && d.kind !== "share" ? <span className="muted small-text"> · {d.note}</span> : null}</td>
                <td><span className={`chip ${d.status === "available" && !d.waiting_signup ? "ok" : ""}`}>{d.waiting_signup && d.status === "available" ? t("disc.s.waiting") : t(`disc.s.${d.status}`)}</span></td>
                <td>{formatDate(d.created_at)}</td>
                <td>{d.status === "available" && <button className="link" onClick={async () => { await api.adminAction("admin_discount_revoke", { id: d.id }).catch(() => {}); load(); }}>{t("disc.revoke")}</button>}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Screenshots of shared posts → approve gives the student the share discount. */
export function ShareClaims() {
  useLang();
  const [rows, setRows] = useState(null);
  const load = () => api.adminAction("admin_share_claims", { status: "pending" }).then((r) => setRows(r.claims)).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  const review = async (id, approve) => {
    const reason = approve ? "" : prompt(t("share2.reject_reason")) || "";
    if (!approve && !reason) return;
    await api.adminAction("admin_share_review", { id, approve, reason }).catch(() => {});
    load();
  };
  return (
    <section className="card" id="shares" aria-labelledby="sh-h">
      <h2 id="sh-h" className="card-title"><Icon name="userPlus" /> {t("share2.admin_title")}</h2>
      {rows === null ? <p className="muted">{t("loading")}</p> : rows.length === 0 ? <p className="muted">{t("share2.none")}</p> : (
        <ul className="claim-list">{rows.map((c) => (
          <li key={c.id} className="claim">
            {c.screenshot_url && <a href={c.screenshot_url} target="_blank" rel="noopener noreferrer"><img src={c.screenshot_url} alt={t("share2.shot_alt")} /></a>}
            <div>
              <strong dir="auto">{c.student?.full_name || "—"}</strong>
              <span className="muted small-text" dir="auto">{c.student?.university} · {formatDate(c.created_at)}</span>
              {c.post_url && <a href={c.post_url} target="_blank" rel="noopener noreferrer" className="small-text" dir="ltr">{c.post_url.slice(0, 60)}</a>}
              <FraudBadge kind="share" id={c.id} fraud={c.fraud} />
              <div className="admin-actions">
                <button className="primary small" onClick={() => review(c.id, true)}>{t("share2.approve")}</button>
                <button className="ghost small" onClick={() => review(c.id, false)}>{t("share2.reject")}</button>
              </div>
            </div>
          </li>))}
        </ul>
      )}
    </section>
  );
}

/** Chat with the admin assistant. It reads data; every change it suggests needs the admin's click. */
export function Assistant({ onChanged }) {
  useLang();
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef(null);
  // Keep the newest message in view inside the chat box only (never scroll the whole page).
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [msgs, busy]);

  async function send(e) {
    e.preventDefault();
    const q = text.trim(); if (!q) return;
    const next = [...msgs, { role: "user", content: q }];
    setMsgs(next); setText(""); setBusy(true);
    try {
      const r = await api.assistant(next.map(({ role, content }) => ({ role, content })));
      setMsgs([...next, { role: "assistant", content: r.reply || "…", proposals: (r.proposals || []).map((p) => ({ ...p, state: "new" })) }]);
    } catch (e2) { setMsgs([...next, { role: "assistant", content: errorText(e2) }]); }
    finally { setBusy(false); }
  }
  async function run(mi, pi) {
    const p = msgs[mi].proposals[pi];
    const set = (state, note = "") => setMsgs((m) => m.map((x, i) => (i !== mi ? x : { ...x, proposals: x.proposals.map((y, j) => (j === pi ? { ...y, state, note } : y)) })));
    set("busy");
    try { await api.adminAction(p.action, p.args); set("done"); onChanged?.(); }
    catch (e) { set("error", errorText(e)); }
  }

  return (
    <section className="card assistant" id="assistant" aria-labelledby="as-h2">
      <h2 id="as-h2" className="card-title"><Icon name="spark" /> {t("asst.title")}</h2>
      <p className="muted small-text">{t("asst.lead")}</p>
      <div className="chat-log" aria-live="polite" ref={log}>
        {msgs.length === 0 && <p className="muted small-text">{t("asst.examples")}</p>}
        {msgs.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <p dir="auto" className="pre">{m.content}</p>
            {m.proposals?.map((p, j) => (
              <div key={j} className="proposal">
                <span dir="auto">⚙ {p.label}</span>
                {p.state === "new" && <><button className="primary small" onClick={() => run(i, j)}>{t("asst.run")}</button><button className="ghost small" onClick={() => setMsgs((ms) => ms.map((x, k) => (k !== i ? x : { ...x, proposals: x.proposals.map((y, l) => (l === j ? { ...y, state: "skipped" } : y)) })))}>{t("asst.skip")}</button></>}
                {p.state === "busy" && <span className="muted">{t("auth.wait")}</span>}
                {p.state === "done" && <span className="ok">✓ {t("asst.done")}</span>}
                {p.state === "skipped" && <span className="muted">{t("asst.skipped")}</span>}
                {p.state === "error" && <span className="err">{p.note}</span>}
              </div>
            ))}
          </div>
        ))}
        {busy && <p className="muted">{t("asst.thinking")}</p>}
      </div>
      <form className="chat-form" onSubmit={send}>
        <label className="sr" htmlFor="asst-in">{t("asst.ph")}</label>
        <input id="asst-in" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={t("asst.ph")} dir="auto" disabled={busy} />
        <button className="primary" disabled={busy || !text.trim()}>{t("asst.send")}</button>
      </form>
    </section>
  );
}

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0"));
const monthName = (m) => new Date(2001, Number(m) - 1, 1).toLocaleDateString("ar-EG", { month: "long" });

/** When subjects bought "for the term" close. Same dates every year; a late payer always keeps access a few weeks. */
export function TermDates() {
  useLang();
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.adminAction("admin_terms").then(setD).catch(() => setD(false)); }, []);
  if (d === null) return null;
  if (d === false) return null;
  const ends = d.terms.ends;
  const setEnd = (i, part, v) => {
    const [m, day] = ends[i].split("-");
    const next = [...ends]; next[i] = part === "m" ? `${v}-${day}` : `${m}-${v}`;
    setD({ ...d, terms: { ...d.terms, ends: next } });
  };
  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try { setD(await api.adminAction("admin_terms", { value: d.terms })); setMsg({ ok: true, text: t("terms.saved") }); }
    catch (e2) { setMsg({ ok: false, text: errorText(e2) }); }
    finally { setBusy(false); }
  }
  return (
    <section className="card" aria-labelledby="terms-h">
      <h2 id="terms-h" className="card-title"><Icon name="clock" /> {t("terms.title")}</h2>
      <p className="muted">{t("terms.lead", { term: d.prices.term.price, summer: d.prices.summer.price, weeks: Math.round(d.prices.summer.days / 7) })}</p>
      <form className="terms-form" onSubmit={save}>
        {ends.map((md, i) => {
          const [m, day] = md.split("-");
          return (
            <fieldset key={i} className="inline-fields">
              <legend>{t(i === 0 ? "terms.t1" : "terms.t2")}</legend>
              <label>{t("terms.day")}<select value={day} onChange={(e) => setEnd(i, "d", e.target.value)}>{DAYS.map((x) => <option key={x} value={x}>{Number(x)}</option>)}</select></label>
              <label>{t("terms.month")}<select value={m} onChange={(e) => setEnd(i, "m", e.target.value)}>{MONTHS.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select></label>
            </fieldset>
          );
        })}
        <label>{t("terms.grace")}
          <input type="number" min={0} max={60} value={d.terms.grace_days} onChange={(e) => setD({ ...d, terms: { ...d.terms, grace_days: Number(e.target.value) } })} />
        </label>
        <button className="primary" disabled={busy}>{t("terms.save")}</button>
      </form>
      <p className="muted small-text">{t("terms.now", { date: formatDate(d.term_until_now.slice(0, 10)) })}</p>
      {msg && <p className={msg.ok ? "ok" : "err"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
    </section>
  );
}
