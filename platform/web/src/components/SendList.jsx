import { useEffect, useMemo, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { getLang, t, useLang } from "../lib/i18n.js";
import { waLink, waNumber } from "../lib/phone.js";
import { defaultTemplate, fill, SEGMENTS, segmentOf, sendState } from "../lib/segments.js";

/** One message, many students: pick a group, edit the message once, then open the chats one after another.
 *  WhatsApp has no free way to send automatically, so the admin presses send in each chat. */
export default function SendList({ rows, start = null, onChanged }) {
  useLang();
  const [seg, setSeg] = useState(start ?? "");
  const [text, setText] = useState("");
  const [opened, setOpened] = useState({});    // ids opened in this session (works before the "last contacted" column exists)
  const [skipped, setSkipped] = useState({});
  const [phones, setPhones] = useState({});
  const [err, setErr] = useState("");
  const count = (s) => rows.filter((r) => segmentOf(r) === s).length;
  useEffect(() => { if (start) setSeg(start); }, [start]);
  useEffect(() => { setText(seg ? defaultTemplate(seg) : ""); setSkipped({}); }, [seg]);

  const list = useMemo(() => rows.filter((r) => segmentOf(r) === seg), [rows, seg]);
  const stateOf = (r) => (opened[r.id] ? "opened" : skipped[r.id] ? "skipped" : sendState(r));
  const ready = list.filter((r) => stateOf(r) === "ready");
  const done = list.filter((r) => stateOf(r) === "opened").length;
  const next = ready[0];
  const when = (d) => new Date(d).toLocaleDateString(getLang() === "ar" ? "ar-EG" : "en-GB");

  function openChat(r) {
    setOpened((x) => ({ ...x, [r.id]: true })); setErr("");
    // The note is the record of who was contacted; the server reads it back as "last contacted".
    api.adminCrmAddNote(r.id, `واتساب: ${fill(text, r)}`.slice(0, 1000)).then(onChanged).catch((e) => setErr(errorText(e)));
  }
  async function savePhone(r) {
    setErr("");
    try { await api.adminCrmSave(r.id, { phone: phones[r.id].trim(), tags: r.tags || [], follow_up_at: r.follow_up_at, follow_up_note: r.follow_up_note }); onChanged(); }
    catch (e) { setErr(errorText(e)); }
  }

  return (
    <section className="card send" id="send-list" aria-labelledby="send-h">
      <h2 id="send-h" className="card-title">{t("send.title")}</h2>
      <p className="muted">{t("send.lead")}</p>
      <label>{t("send.who")}
        <select value={seg} onChange={(e) => setSeg(e.target.value)}>
          <option value="">{t("send.pick")}</option>
          {SEGMENTS.map((s) => <option key={s} value={s} disabled={!count(s)}>{t(`seg.${s}`)} ({count(s)})</option>)}
        </select>
      </label>
      {seg && <>
        <label>{t("send.msg")}
          <textarea rows={5} maxLength={900} dir="auto" value={text} onChange={(e) => setText(e.target.value)} aria-describedby="send-hint" />
          <span id="send-hint" className="hint">{t("send.hint")}</span>
        </label>
        <div className="send-now" aria-live="polite">
          {next ? <>
            <p><strong dir="auto">{next.name || next.email}</strong><span className="muted"> {t("send.progress", { done, left: ready.length })}</span></p>
            <p className="crm-msg" dir="auto">{fill(text, next)}</p>
            <div className="admin-actions">
              <a className={`primary btn ${text.trim() ? "" : "off"}`} href={text.trim() ? waLink(next.phone, fill(text, next)) : undefined} target="_blank" rel="noopener noreferrer" onClick={() => text.trim() && openChat(next)}>{t("send.open")}</a>
              <button type="button" className="ghost" onClick={() => setSkipped((x) => ({ ...x, [next.id]: true }))}>{t("send.skip")}</button>
            </div>
          </> : <p>{t(done ? "send.finished" : "send.nobody", { n: done })}</p>}
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <ul className="send-list">
          {list.map((r) => {
            const s = stateOf(r);
            return (
              <li key={r.id}>
                <span dir="auto">{r.name || r.email}</span>
                <span className={`send-tag s-${s}`}>{t(`send.s.${s}`, { d: r.contacted_at ? when(r.contacted_at) : "" })}</span>
                {s === "no_phone" && <form className="send-phone" onSubmit={(e) => { e.preventDefault(); savePhone(r); }}>
                  <input type="tel" dir="ltr" inputMode="tel" aria-label={`${t("crm.phone")} ${r.name || r.email}`} placeholder="01xxxxxxxxx" value={phones[r.id] ?? r.phone ?? ""} onChange={(e) => setPhones({ ...phones, [r.id]: e.target.value })} />
                  <button className="ghost small" disabled={!waNumber(phones[r.id])}>{t("crm.save")}</button></form>}
              </li>
            );
          })}
        </ul>
      </>}
    </section>
  );
}
