import { GUEST } from "../lib/guest.js";
import { useState } from "react";
import { t, useLang } from "../lib/i18n.js";

const KEY = (id) => `m3_welcome_done_${id}`;
const read = (id) => { try { return localStorage.getItem(KEY(id)) === "1"; } catch { return false; } };
const save = (id) => { try { localStorage.setItem(KEY(id), "1"); } catch { /* private mode: it just shows again next time */ } };

/** First-time guide at the top of the home page: how Mo3ed works in five steps. Closes with "got it" and can be
 *  reopened from the "how it works" link. */
export default function Welcome({ userId, isNew, forceOpen, onClose }) {
  useLang();
  const [hidden, setHidden] = useState(() => read(userId));
  if (!forceOpen && (hidden || !isNew)) return null;
  const close = () => { save(userId); setHidden(true); onClose?.(); };
  const steps = [1, 2, 3, 4, 5];
  return (
    <section className="card welcome" role="region" aria-labelledby="wel-h">
      <h2 id="wel-h">👋 {t("wel.title")}</h2>
      <p className="muted">{t("wel.lead")}</p>
      <ol className="wel-steps">
        {steps.map((n) => { const k = GUEST && n === 5 ? "guest.s5" : `wel.s${n}`; return <li key={n}><strong>{t(k)}</strong> <span className="muted">{t(`${k}_d`)}</span></li>; })}
      </ol>
      <p className="small-text muted">💡 {t("wel.tip")}</p>
      <button className="primary" onClick={close}>{t("wel.ok")}</button>
    </section>
  );
}
