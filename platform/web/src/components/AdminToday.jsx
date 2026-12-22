import { t, useLang } from "../lib/i18n.js";
import { segmentOf, sendState } from "../lib/segments.js";

const today = () => new Date().toLocaleDateString("en-CA");

/** "شغل النهارده": what needs the owner now, most urgent first, each with the button that does it. */
export default function AdminToday({ rows, pending, onGo, onSend }) {
  useLang();
  if (!rows) return null;
  const canSend = (seg) => rows.filter((r) => segmentOf(r) === seg && ["ready", "no_phone"].includes(sendState(r))).length;
  const follow = rows.filter((r) => r.follow_up_at && r.follow_up_at <= today()).length;
  const noPhone = rows.filter((r) => sendState(r) === "no_phone").length;
  const items = [
    pending > 0 && ["pay", pending, () => onGo("money"), "today.pay_btn"],
    follow > 0 && ["follow", follow, () => onGo("students"), "today.follow_btn"],
    ...["trial_ending", "over_used", "over_untried", "new"].map((s) => onSend && canSend(s) > 0 && [s, canSend(s), () => onSend(s), "today.send_btn"]),
  ].filter(Boolean);
  return (
    <section className="today" aria-labelledby="today-h">
      <h2 id="today-h">{t("today.title")}</h2>
      {items.length === 0 ? <p>{t("today.none")}</p> : (
        <ul>{items.map(([k, n, go, btn]) => (
          <li key={k}><b>{n}</b><div><strong>{t(`today.${k}`)}</strong><span>{t(`today.${k}_d`)}</span></div><button onClick={go}>{t(btn)}</button></li>))}
        </ul>)}
      {noPhone > 0 && <p className="today-note">{t("today.no_phone", { n: noPhone, all: rows.length })}</p>}
    </section>
  );
}
