import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, getLang, t, useLang } from "../lib/i18n.js";

const KINDS = ["start", "trial_ending", "review_t1_2027", "term2_2027", "review_t2_2027", "summer_2027"];

/** Who got which email, newest first. Loads only when opened. */
function EmailLog() {
  const [rows, setRows] = useState(null);
  const [kind, setKind] = useState("");
  const [err, setErr] = useState("");
  const load = () => { setErr(""); api.emails("log").then((r) => setRows(r.log ?? [])).catch((e) => setErr(errorText(e))); };
  const shown = (rows ?? []).filter((r) => !kind || r.kind === kind);
  const time = (iso) => new Date(iso).toLocaleTimeString(getLang() === "ar" ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });
  return (
    <details className="em-log" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
      <summary>{t("em.log")}</summary>
      {err && <p className="err" role="alert">{err}</p>}
      {rows && !rows.length && <p className="muted">{t("em.log_none")}</p>}
      {rows?.length > 0 && <>
        <div className="admin-actions"><label>{t("em.log_kind")} <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">{`${t("em.log_all")} (${rows.length})`}</option>
          {KINDS.map((k) => [k, rows.filter((r) => r.kind === k).length]).filter(([, n]) => n).map(([k, n]) => <option key={k} value={k}>{`${t(`em.${k}`)} (${n})`}</option>)}
        </select></label></div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("em.log")}>
          <table className="data-table">
            <thead><tr><th scope="col">{t("em.log_student")}</th><th scope="col">{t("em.log_kind")}</th><th scope="col">{t("em.log_status")}</th><th scope="col">{t("em.log_at")}</th></tr></thead>
            <tbody>{shown.map((r) => <tr key={r.id}>
              <td>{r.name || "—"}<br /><span className="muted small-text" dir="ltr">{r.email}</span></td>
              <td>{t(`em.${r.kind}`)}</td><td>{t(`em.s_${r.status}`)}</td><td>{formatDate(r.at)}، {time(r.at)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
    </details>
  );
}

/** Automatic student emails: see the state, send yourself a sample, then turn them on or off. */
export default function AutoEmails() {
  useLang();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [days, setDays] = useState({});   // dates picked but not saved yet, by campaign
  useEffect(() => { api.emails("status").then(setS).catch((e) => setErr(errorText(e))); }, []);
  async function run(action, args, note) {
    setBusy(true); setErr(""); setMsg("");
    try { setS(await api.emails(action, args)); setMsg(note); } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  }
  return (
    <section className="card" aria-labelledby="em-h">
      <h2 id="em-h" className="card-title">{t("em.title")}</h2>
      <p className="muted">{t("em.lead")}</p>
      {s && <>
        <p><strong>{t(!s.ready ? "em.not_ready" : s.enabled ? "em.on" : "em.off")}</strong> <span className="muted small-text">{t("em.counts", { sent: s.sent, failed: s.failed, stopped: s.stopped })}</span></p>
        <div className="admin-actions">
          <button type="button" className="ghost" disabled={busy || !s.ready} onClick={() => run("test", {}, t("em.tested"))}>{t("em.test")}</button>
          <button type="button" className={s.enabled ? "ghost" : "primary"} disabled={busy || (!s.ready && !s.enabled)} onClick={() => run("enable", { on: !s.enabled }, t("em.saved"))}>{t(s.enabled ? "em.turn_off" : "em.turn_on")}</button>
        </div>
        {(s.campaigns ?? []).map((c) => {
          const sendOn = days[c.kind] ?? c.send_on;
          return <div className="em-campaign" key={c.kind} role="group" aria-label={t(`em.${c.kind}`)}>
            <h3>{t(`em.${c.kind}`)}</h3>
            <p className="muted">{t(`em.${c.kind}_lead`)}</p>
            <p><strong>{t(`em.c_${c.status}`, { date: formatDate(`${c.send_on}T12:00:00Z`) })}</strong></p>
            {c.status !== "done" && <div className="admin-actions" style={{ alignItems: "end" }}>
              {c.status === "draft" && <label>{t("em.c_day")} <input type="date" value={sendOn} onChange={(e) => setDays({ ...days, [c.kind]: e.target.value })} /></label>}
              <button type="button" className="ghost" disabled={busy || !s.ready} onClick={() => run("test_campaign", { kind: c.kind }, t("em.c_tested"))}>{t("em.test")}</button>
              {c.status === "draft"
                ? <button type="button" className="primary" disabled={busy || !s.ready || !sendOn} onClick={() => run("campaign", { kind: c.kind, on: true, send_on: sendOn }, t("em.saved"))}>{t("em.c_schedule")}</button>
                : <button type="button" className="ghost" disabled={busy} onClick={() => run("campaign", { kind: c.kind, on: false }, t("em.saved"))}>{t("em.c_cancel")}</button>}
            </div>}
          </div>;
        })}
        <EmailLog />
      </>}
      {msg && <p className="ok" role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
