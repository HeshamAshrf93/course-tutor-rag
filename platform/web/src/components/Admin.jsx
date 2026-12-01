import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { getLang, t, useLang } from "../lib/i18n.js";

const TABS = ["submitted", "approved", "rejected"];

export default function Admin({ onBack }) {
  useLang();
  const [allowed, setAllowed] = useState(null);
  const [tab, setTab] = useState("submitted");
  const [rows, setRows] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => { api.amAdmin().then(setAllowed); }, []);
  const load = () => { setRows(null); api.adminList(tab).then(setRows).catch((e) => { setRows([]); setMsg(errorText(e)); }); };
  useEffect(() => { if (allowed) load(); }, [allowed, tab]);

  async function review(r, approve) {
    let reason = "";
    if (!approve) {
      reason = prompt(t("admin.reject_prompt"), t("admin.reject_default")) || "";
      if (!reason.trim()) return;
    }
    setMsg("");
    try { await api.adminReview(r.id, approve, reason.trim()); setMsg(t(approve ? "admin.approved_msg" : "admin.rejected_msg", { ref: r.ref })); load(); }
    catch (e) { setMsg(errorText(e)); load(); }
  }

  const back = <button className="ghost" onClick={onBack}>‹ {t("admin.back")}</button>;
  if (allowed === null) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!allowed) return <main className="wide" id="main"><p>{errorText("forbidden")}</p>{back}</main>;
  const locale = getLang() === "ar" ? "ar-EG" : "en-GB";

  return (
    <main className="wide" id="main" tabIndex={-1}>
      {back}
      <StudentTools />
      <h1 className="h-underline">{t("admin.title")}</h1>
      <p className="info-strip">ⓘ {t("admin.lead")}</p>
      <div className="tabs-2 admin-tabs" role="tablist">
        {TABS.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{t(`admin.tab.${k}`)}</button>
        ))}
      </div>
      <p role="status" className="ok">{msg}</p>
      {rows === null ? <p className="muted">{t("loading")}</p> : rows.length === 0 ? <p className="muted">{t("admin.empty")}</p> : (
        <ul className="admin-list">
          {rows.map((r) => (
            <li key={r.id} className="card admin-row">
              <div className="admin-info">
                <p><strong dir="ltr">{r.ref}</strong> · <span dir="auto">{r.subject?.name}</span></p>
                <dl>
                  <dt>{t("admin.student")}</dt><dd dir="auto">{r.student?.full_name} · {r.student?.faculty} · {r.student?.university}</dd>
                  <dt>{t("admin.amount")}</dt><dd><strong>{t("pay.price", { price: r.amount })}</strong> · {t(`pay.${r.method}`)}</dd>
                  <dt>{t("admin.from")}</dt><dd dir="ltr">{r.sender}</dd>
                  <dt>{t("admin.txn")}</dt><dd dir="ltr">{r.txn_ref}</dd>
                  <dt>{t("admin.sent")}</dt><dd>{r.submitted_at ? new Date(r.submitted_at).toLocaleString(locale) : "—"}</dd>
                  {r.reject_reason && <><dt>{t("admin.reason")}</dt><dd dir="auto">{r.reject_reason}</dd></>}
                </dl>
              </div>
              {r.receipt_url
                ? <a href={r.receipt_url} target="_blank" rel="noopener noreferrer" className="receipt"><img src={r.receipt_url} alt={r.ref} /></a>
                : <p className="muted receipt">{t("admin.no_receipt")}</p>}
              {tab === "submitted" && (
                <div className="admin-actions">
                  <button className="primary" onClick={() => review(r, true)}>{t("admin.approve")}</button>
                  <button className="ghost" onClick={() => review(r, false)}>{t("admin.reject")}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

/** Find a student by email: remove a device, sign out the active device, enable the professor dashboard. */
function StudentTools() {
  useLang();
  const [email, setEmail] = useState("");
  const [st, setSt] = useState(undefined);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function find(e) {
    e?.preventDefault();
    if (!email.includes("@")) return;
    setBusy(true); setMsg("");
    try { setSt(await api.adminStudent(email)); } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  async function act(fn) {
    setBusy(true); setMsg("");
    try { await fn(); setMsg(t("admin.done")); await find(); } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  const when = (d) => (d ? new Date(d).toLocaleString(getLang() === "ar" ? "ar-EG" : "en-GB") : "—");

  return (
    <section className="card" aria-labelledby="stu-h">
      <h2 id="stu-h">👤 {t("admin.students")}</h2>
      <form className="row-form" onSubmit={find}>
        <label className="sr" htmlFor="stu-email">{t("admin.email_ph")}</label>
        <input id="stu-email" type="email" dir="ltr" placeholder={t("admin.email_ph")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="primary" disabled={busy}>{t("admin.search")}</button>
      </form>
      <p role="status" className="ok">{msg}</p>
      {st === null && <p className="muted">{t("admin.no_student")}</p>}
      {st && (
        <div className="student-box">
          <p><strong>{st.name || "—"}</strong> · <span dir="ltr">{st.email}</span></p>
          {st.blocked && <p className="err">{t("admin.blocked", { r: st.blocked })}</p>}
          <h3>{t("admin.devices")}</h3>
          <ul className="device-list">
            {st.devices.map((d) => (
              <li key={d.id}>
                <span className="muted small-text" dir="ltr">{(d.agent || "").slice(0, 70)}</span>
                <span className="muted small-text">{t("admin.last_seen")}: {when(d.last)}</span>
                <button className="ghost small" disabled={busy} onClick={() => act(() => api.adminRemoveDevice(d.id))}>{t("admin.remove_device")}</button>
              </li>
            ))}
          </ul>
          <div className="admin-actions">
            <button className="ghost small" disabled={busy || !st.session_at} onClick={() => act(() => api.adminResetSession(st.id))}>{t("admin.reset_session")}</button>
            <button className="ghost small" disabled={busy} onClick={() => act(() => api.adminSetTeacher(st.id, !st.teacher))}>{st.teacher ? t("admin.teacher_off") : t("admin.teacher_on")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
