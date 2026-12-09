import { useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";

const HOURS = [8, 10, 12, 14, 16, 17, 18, 19, 20, 21, 22];
const fmtHour = (h) => new Date(2000, 0, 1, h).toLocaleTimeString("ar-EG", { hour: "numeric" });

/** Puts the study plan and exams in the student's own calendar (Google / Apple / Outlook) as a subscription that
 *  updates by itself. The link holds a secret token, so it can be reset if shared by mistake. */
export default function CalendarSync() {
  useLang();
  const [feed, setFeed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function run(opts, note = "") {
    setBusy(true); setErr(""); setMsg("");
    try { setFeed(await api.calendarFeed(opts)); if (note) setMsg(note); }
    catch (e) { setErr(errorText(e)); }
    setBusy(false);
  }
  const webcal = feed?.url.replace(/^https:/, "webcal:");
  const google = webcal && `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
  async function copy() {
    try { await navigator.clipboard.writeText(feed.url); setMsg(t("cal.copied")); } catch { setErr(t("cal.copy_failed")); }
  }

  return (
    <section className="card cal-sync" aria-labelledby="cal-h">
      <h2 id="cal-h" className="card-title"><Icon name="clock" /> {t("cal.title")}</h2>
      <p className="muted">{t("cal.lead")}</p>
      {!feed ? (
        <button className="primary" onClick={() => run({})} disabled={busy}>{busy ? t("loading") : t("cal.start")}</button>
      ) : (
        <>
          <div className="admin-actions">
            <a className="primary btn-link" href={google} target="_blank" rel="noopener">{t("cal.google")}</a>
            <a className="ghost btn-link" href={webcal}>{t("cal.apple")}</a>
            <button type="button" className="ghost" onClick={copy}>{t("cal.copy")}</button>
          </div>
          <label className="inline">{t("cal.hour")}
            <select value={feed.study_hour} onChange={(e) => run({ hour: Number(e.target.value) }, t("cal.hour_saved"))} disabled={busy}>
              {HOURS.map((h) => <option key={h} value={h}>{fmtHour(h)}</option>)}
            </select>
          </label>
          <ul className="muted small-text cal-notes">
            <li>{t("cal.note_refresh")}</li>
            <li>{t("cal.note_private")} <button type="button" className="link" onClick={() => run({ reset: true }, t("cal.reset_done"))} disabled={busy}>{t("cal.reset")}</button></li>
          </ul>
        </>
      )}
      {msg && <p className="ok" role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

/** "Add to Google Calendar" for one exam: a real event in the student's own calendar, so Google's own reminders apply. */
export function googleExamLink(a, subject = "") {
  const d = a.due_date.replace(/-/g, "");
  const next = new Date(a.due_date + "T00:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
  const n = next.toISOString().slice(0, 10).replace(/-/g, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: `📝 ${a.title}${subject ? ` (${subject})` : ""}`, dates: `${d}/${n}`,
    details: `${t("cal.exam_details")} ${location.origin}/#/plan/${a.id}`, ctz: "Africa/Cairo" });
  return `https://calendar.google.com/calendar/render?${q}`;
}
