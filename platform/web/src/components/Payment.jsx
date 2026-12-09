import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import ShareDiscount from "./ShareDiscount.jsx";

const METHODS = ["instapay", "vodafone_cash"];

/** Manual payment: the server issues a reference + amount, the student transfers and submits proof, an admin confirms. */
export default function Payment({ subjectId, onPaid }) {
  useLang();
  const [info, setInfo] = useState(null);
  const [req, setReq] = useState(null);       // current open/last request
  const [payTo, setPayTo] = useState("");
  const [f, setF] = useState({ sender: "", txn: "", file: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [plan, setPlan] = useState("term");   // "term" = until the end of the term, "summer" = summer course (5 weeks)

  const loadInfo = () => api.payInfo(subjectId).then((i) => {
    setInfo(i);
    // start on the open request's plan, or the first one that can be bought now
    const first = i?.open_plan ?? (i?.plans ?? []).find((p) => p.available !== false)?.id;
    if (first) setPlan(first);
  }).catch(() => setInfo(null));
  async function useCredit() {
    setBusy(true); setErr("");
    try { await api.payUseCredit(subjectId); onPaid(); } catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    loadInfo();
    api.payRequests(subjectId).then((rs) => {
      const last = rs[0];
      if (last) setReq(last);
      if (last?.status === "approved") onPaid();
      // An open request picks up any discount that arrived after it was made (the server recomputes the amount).
      if (last?.status === "pending") {
        api.payCreate(subjectId, last.method, last.plan ?? "term").then((r) => { if (r.free) onPaid(); else { setReq(r.request); setPayTo(r.pay_to); } }).catch(() => {});
      }
    });
  }, [subjectId]);

  async function start(method) {
    setBusy(true); setErr("");
    try { const r = await api.payCreate(subjectId, method, plan); if (r.free) { onPaid(); return; } setReq(r.request); setPayTo(r.pay_to); }
    catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { const r = await api.paySubmit(req.id, f.sender.trim(), f.txn.trim(), f.file); setReq(r.request); }
    catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  if (!info) return null;
  const methodName = (m) => t(`pay.${m}`);

  if (req?.status === "submitted") {
    return (
      <section className="card pay waiting" aria-live="polite">
        <h2>◷ {t("pay.review_title")}</h2>
        <p>{t("pay.review_body", { ref: req.ref })}</p>
      </section>
    );
  }

  if (req?.status === "pending" && (payTo || info.pay_to?.[req.method])) {
    const to = payTo || info.pay_to[req.method];
    const link = info.pay_links?.[req.method];
    return (
      <section className="card pay">
        <h2>{t("pay.transfer_title", { amount: req.amount, method: methodName(req.method) })}</h2>
        {link && <PayLink link={link} label={methodName(req.method)} />}
        <ol className="pay-steps">
          <li>{link ? t("pay.step1_link") : t("pay.step1", { amount: req.amount })}{" "}
            <span className="copy-row"><strong dir="ltr" className="copy">{to}</strong>
              <button type="button" className="link" onClick={() => navigator.clipboard?.writeText(to)}>{t("pay.copy")}</button></span></li>
          <li>{t("pay.step2")}{" "}
            <span className="copy-row"><strong dir="ltr" className="copy">{req.ref}</strong>
              <button type="button" className="link" onClick={() => navigator.clipboard?.writeText(req.ref)}>{t("pay.copy")}</button></span></li>
          <li>{t("pay.step3")}</li>
        </ol>
        <form onSubmit={submit} className="pay-form">
          <label>{t("pay.sender")}
            <input dir="ltr" required minLength={4} maxLength={60} value={f.sender} onChange={(e) => setF({ ...f, sender: e.target.value })}
              inputMode={req.method === "vodafone_cash" ? "tel" : "text"} placeholder="010xxxxxxxx" />
          </label>
          <label>{t("pay.txn")}
            <input dir="ltr" required minLength={4} maxLength={60} value={f.txn} onChange={(e) => setF({ ...f, txn: e.target.value })} />
          </label>
          <label>{t("pay.receipt")}
            <input type="file" required accept="image/jpeg,image/png,image/webp" onChange={(e) => setF({ ...f, file: e.target.files?.[0] ?? null })} />
          </label>
          <button className="primary big" disabled={busy || f.sender.trim().length < 4 || f.txn.trim().length < 4 || !f.file}>{busy ? t("auth.wait") : t("pay.submit")}</button>
          {err && <p role="alert" className="err">{err}</p>}
        </form>
        <p className="hint">{t("pay.valid")}</p>
      </section>
    );
  }

  return (
    <section className="card pay unlock">
      <span className="lock" aria-hidden="true">🔒</span>
      <h2>{info.review_only ? t("plan.go_term") : t("pay.unlock")}</h2>
      {info.credits > 0 && (
        <div className="banner ok credit-box">🎟 {t("plan.credits_left", { n: info.credits })}
          <button className="primary small" disabled={busy} onClick={useCredit}>{t("plan.use_credit")}</button></div>
      )}
      <fieldset className="plans">
        <legend className="sr">{t("plan.choose")}</legend>
        {(info.plans ?? []).map((p) => {
          const final = Math.max(0, p.price - (p.discount || 0));
          return (
            <label key={p.id} className={`plan-opt ${plan === p.id ? "on" : ""} ${p.available === false ? "off" : ""}`}>
              <input type="radio" name="plan" value={p.id} checked={plan === p.id} disabled={p.available === false} onChange={() => setPlan(p.id)} />
              <span className="plan-name">{t(`plan.${p.id}`)}</span>
              <span className="small-text">{t(`plan.${p.id}_what`)}</span>
              <span className="price">
                {p.discount > 0 && <s className="muted">{t("pay.price", { price: p.price })}</s>} {t("pay.price", { price: final })}
                {p.discount > 0 && <span className="chip ok">{t("pay.discount", { n: Math.min(p.discount, p.price) })}</span>}
              </span>
              <span className="muted small-text">{p.available === false ? t("plan.opens_on", { date: formatDate(p.opens_at) })
                : p.id === "summer" ? t("plan.summer_until", { n: Math.round((p.days || 35) / 7) }) : t("plan.term_until", { date: formatDate(p.until.slice(0, 10)) })}</span>
              {final === 0 && <span className="ok small-text">{t("pay.free")}</span>}
            </label>
          );
        })}
      </fieldset>
      {req?.status === "rejected" && <p className="err">{t("pay.rejected", { reason: req.reject_reason ? `: ${req.reject_reason}` : "" })}</p>}
      {req?.status === "expired" && <p className="muted">{t("pay.expired")}</p>}
      <p className="pay-choose">{t("pay.choose")}</p>
      <div className="methods" role="group" aria-label={t("pay.choose")}>
        {METHODS.filter((k) => info.pay_to?.[k]).map((k) => (
          <button key={k} className="method" disabled={busy || (info.plans ?? []).find((p) => p.id === plan)?.available === false} onClick={() => start(k)}>{methodName(k)}</button>
        ))}
      </div>
      {err && <p role="alert" className="err">{err}</p>}
      <ShareDiscount info={info} onChanged={loadInfo} />
    </section>
  );
}

/** QR for paying from a computer (scan with the phone) + a button for paying from the phone itself. */
function PayLink({ link, label }) {
  const canvas = useRef(null);
  useEffect(() => {
    import("qrcode").then((QR) => QR.toCanvas(canvas.current, link, { width: 200, margin: 1, errorCorrectionLevel: "M" })).catch(() => {});
  }, [link]);
  return (
    <div className="paylink">
      <a className="primary btn-pay" href={link} target="_blank" rel="noopener noreferrer">{t("pay.pay_with", { method: label })}</a>
      <figure className="qr">
        <canvas ref={canvas} role="img" aria-label={`QR · ${label}`} />
        <figcaption className="hint">{t("pay.scan")}</figcaption>
      </figure>
    </div>
  );
}
