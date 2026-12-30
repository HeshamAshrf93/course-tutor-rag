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

const MAX_OFF = { term: 600, summer: 350, review: 150 };   // the server checks against the real prices
const offText = (n, percent) => (percent ? (Number(n) >= 100 ? t("disc.free") : `${n}%`) : `${n} ${t("egp")}`);
const scopeText = (count, category) => `${count ? t(`disc.n.${Math.min(count, 3)}`, { n: count }) : t("disc.n.all")} · ${category ? t(`plan.${category}`) : t("disc.any")}`;
/** The stored list of plans back to the choice in the form ("" = any). */
const categoryOf = (plans) => (!plans || plans.length > 2 ? "" : plans.includes("term") ? "term" : plans[0]);

/** Personal discounts the admin gives to people he chooses. */
export function Discounts() {
  useLang();
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ email: "", type: "free", amount: 100, subjects: "1", category: "", note: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => api.adminDiscounts().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);

  async function grant(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const value = { ...(f.type === "free" ? { free: true } : f.type === "percent" ? { percent: Number(f.amount) } : { amount: Number(f.amount) }),
      subjects: f.subjects === "all" ? "all" : Number(f.subjects), category: f.category };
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
        <label>{t("disc.type")}<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, amount: e.target.value === "percent" ? 30 : 100, subjects: f.subjects === "all" && e.target.value !== "percent" ? "1" : f.subjects })}>
          <option value="free">{t("disc.type_free")}</option>
          <option value="amount">{t("disc.type_amount")}</option>
          <option value="percent">{t("disc.type_percent")}</option>
        </select></label>
        {f.type !== "free" && <label>{f.type === "percent" ? t("disc.percent") : t("disc.amount")}<input type="number" required min={1} max={f.type === "percent" ? 100 : MAX_OFF[f.category || "term"]} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>}
        <label>{t("disc.subjects")}<select value={f.subjects} onChange={(e) => setF({ ...f, subjects: e.target.value })}>
          {[1, 2, 3, 4, 5, 6].map((k) => <option key={k} value={k}>{t(`disc.n.${Math.min(k, 3)}`, { n: k })}</option>)}
          {f.type === "percent" && <option value="all">{t("disc.n.all")}</option>}
        </select></label>
        <label>{t("disc.category")}<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          <option value="">{t("disc.any")}</option>
          {["term", "review", "summer"].map((k) => <option key={k} value={k}>{t(`plan.${k}`)}</option>)}
        </select></label>
        <label>{t("disc.note")}<input maxLength={200} value={f.note} placeholder={t("disc.note_ph")} onChange={(e) => setF({ ...f, note: e.target.value })} dir="auto" /></label>
        <button className="primary" disabled={busy}>{t("disc.give")}</button>
      </form>
      <p className="info-strip small">{t("disc.will", { off: offText(f.type === "free" ? 100 : f.amount, f.type !== "amount"), on: scopeText(f.subjects === "all" ? 0 : Number(f.subjects), f.category) })}</p>
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "ok" : "err"}>{msg.text}</p>}
      {rows === null ? <p className="muted">{t("loading")}</p> : rows.length === 0 ? <p className="muted">{t("disc.none")}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("disc.title")}>
          <table className="data-table">
            <thead><tr><th>{t("disc.student")}</th><th>{t("disc.off")}</th><th>{t("disc.kind")}</th><th>{t("disc.status")}</th><th>{t("disc.date")}</th><th /></tr></thead>
            <tbody>{rows.map((d) => (
              <tr key={d.id}>
                <td dir="auto">{d.student?.full_name || "—"}<br /><span className="muted small-text" dir="ltr">{d.email}</span></td>
                <td>{offText(d.amount, d.kind.startsWith("percent"))}<br /><span className="muted small-text">{scopeText(d.kind === "percent" ? 0 : d.subjects ?? 1, categoryOf(d.plans))}{d.subjects > 1 && d.status !== "revoked" ? ` · ${t("disc.left", { n: d.left })}` : ""}</span></td>
                <td>{t(`disc.k.${d.kind}`)}{d.note && d.kind !== "share" ? <span className="muted small-text"> · {d.note}</span> : null}</td>
                <td><span className={`chip ${d.status === "available" && !d.waiting_signup ? "ok" : ""}`}>{d.waiting_signup && d.status === "available" ? t("disc.s.waiting") : t(`disc.s.${d.status}`)}</span></td>
                <td>{formatDate(d.created_at)}</td>
                <td>{d.status === "available" && <button className="link" onClick={async () => { setMsg(null); try { await api.adminAction("admin_discount_revoke", { id: d.id }); setMsg({ ok: true, text: t("disc.revoked_msg") }); } catch (e) { setMsg({ ok: false, text: errorText(e) }); } load(); }}>{t("disc.revoke")}</button>}</td>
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
    try { setD(await api.adminAction("admin_terms", { value: d.terms, review: d.review })); setMsg({ ok: true, text: t("terms.saved") }); }
    catch (e2) { setMsg({ ok: false, text: errorText(e2) }); }
    finally { setBusy(false); }
  }
  return (
    <section className="card" aria-labelledby="terms-h">
      <h2 id="terms-h" className="card-title"><Icon name="clock" /> {t("terms.title")}</h2>
      <p className="muted">{t("terms.lead", { term: d.offer?.price ?? d.prices.term.price, review: d.prices.review.price, summer: d.prices.summer.price, weeks: Math.round(d.prices.summer.days / 7) })}</p>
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
        {(d.review?.opens ?? []).map((md, i) => {
          const [m, day] = md.split("-");
          const setR = (part, v) => { const next = [...d.review.opens]; next[i] = part === "m" ? `${v}-${day}` : `${m}-${v}`; setD({ ...d, review: { opens: next } }); };
          return (
            <fieldset key={`r${i}`} className="inline-fields">
              <legend>{t(i === 0 ? "terms.review_t1" : "terms.review_t2")}</legend>
              <label>{t("terms.day")}<select value={day} onChange={(e) => setR("d", e.target.value)}>{DAYS.map((x) => <option key={x} value={x}>{Number(x)}</option>)}</select></label>
              <label>{t("terms.month")}<select value={m} onChange={(e) => setR("m", e.target.value)}>{MONTHS.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select></label>
            </fieldset>
          );
        })}
        <label>{t("terms.grace")}
          <input type="number" min={0} max={60} value={d.terms.grace_days} onChange={(e) => setD({ ...d, terms: { ...d.terms, grace_days: Number(e.target.value) } })} />
        </label>
        <button className="primary" disabled={busy}>{t("terms.save")}</button>
      </form>
      <p className="muted small-text">{t("terms.now", { date: formatDate(d.term_until_now.slice(0, 10)) })}
        {d.review_now && <> {t("terms.review_now", { state: t(d.review_now.open ? "terms.review_open" : "terms.review_closed"), opens: formatDate(d.review_now.opens), closes: formatDate(d.review_now.closes) })}</>}</p>
      {msg && <p className={msg.ok ? "ok" : "err"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
    </section>
  );
}

/** Past exams students shared: the admin approves (optionally fixing subject name/year) or rejects. */
export function ExamBank() {
  useLang();
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState({});
  const load = () => api.adminAction("admin_bank").then((r) => setRows(r.exams)).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  async function decide(x, decide) {
    const e = edit[x.id] ?? {};
    const r = await api.adminAction("admin_bank", { id: x.id, decide, subject_name: e.subject_name ?? x.subject_name, year: e.year ?? x.year });
    setRows(r.exams);
  }
  if (rows === null) return null;
  return (
    <section className="card" aria-labelledby="bank-h">
      <h2 id="bank-h" className="card-title"><Icon name="book" /> {t("admin.bank_title")}</h2>
      <p className="muted">{t("admin.bank_lead")}</p>
      {rows.length === 0 ? <p className="muted">{t("admin.bank_none")}</p> : rows.map((x) => (
        <article key={x.id} className="bank-item">
          <p><strong dir="auto">{x.title}</strong> · <span dir="auto">{x.university}</span></p>
          <div className="inline-fields">
            <label>{t("owner.subject")}<input dir="auto" defaultValue={x.subject_name} onChange={(e) => setEdit({ ...edit, [x.id]: { ...edit[x.id], subject_name: e.target.value } })} /></label>
            <label>{t("bank.year")}<input type="number" min={2000} max={2100} defaultValue={x.year ?? ""} onChange={(e) => setEdit({ ...edit, [x.id]: { ...edit[x.id], year: Number(e.target.value) || null } })} /></label>
          </div>
          <details><summary>{t("admin.bank_text")}</summary><pre className="bank-body" dir="auto">{x.body}</pre></details>
          <div className="admin-actions">
            <button className="primary small" onClick={() => decide(x, "approve")}>{t("admin.bank_approve")}</button>
            <button className="ghost small" onClick={() => decide(x, "reject")}>{t("admin.bank_reject")}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
