import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";

/** The success measure of the student memory: of the mistakes asked about again within 14 days, how many were right. Totals only. */
export default function MemoryStats() {
  useLang();
  const [d, setD] = useState(null);
  useEffect(() => { api.adminMemoryStats().then(setD).catch(() => {}); }, []);
  if (!d) return null;
  const line = (x) => (x.asked ? t("ms.line", { pct: Math.round((100 * x.right) / x.asked), right: x.right, asked: x.asked }) : t("ms.none", { n: x.wrong }));
  return (
    <section className="card" aria-labelledby="ms-h">
      <h2 id="ms-h" className="card-title"><Icon name="target" /> {t("ms.title")}</h2>
      <p className="muted small-text">{t("ms.lead", { n: d.target })}</p>
      <p><strong>{t("ms.before")}</strong> {line(d.before)}</p>
      <p><strong>{t("ms.after")}</strong> {line(d.after)}</p>
    </section>
  );
}
