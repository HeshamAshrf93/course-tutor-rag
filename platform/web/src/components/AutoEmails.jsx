import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

/** Automatic student emails: see the state, send yourself a sample, then turn them on or off. */
export default function AutoEmails() {
  useLang();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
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
      </>}
      {msg && <p className="ok" role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
