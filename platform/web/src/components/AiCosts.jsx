import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";
import Icon from "./Icons.jsx";

const n = (v) => Number(v ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** What the AI really cost, per part of the site and per student, from the tokens of every call. */
export default function AiCosts({ days }) {
  useLang();
  const [d, setD] = useState(null);
  useEffect(() => { let on = true; setD(null); api.adminAiCosts(days).then((x) => on && setD(x)).catch(() => on && setD(false)); return () => { on = false; }; }, [days]);
  return (
    <section className="card" aria-labelledby="aic-h">
      <h2 id="aic-h" className="card-title"><Icon name="coins" /> {t("aic.title")}</h2>
      <p className="muted small-text">{t("aic.lead")}</p>
      {d === null ? <p className="muted">{t("loading")}</p> : d === false ? <p className="err">{errorText("upstream")}</p>
        : !d.calls ? <p className="muted">{t("aic.none")}</p> : <>
        <p><strong>{t("aic.total", { egp: n(d.total), calls: n(d.calls), date: formatDate(d.since) })}</strong></p>
        <p className="small-text">{d.by_fn.map((f) => `${t(`aic.fn.${f.fn}`)}: ${n(f.egp)} ${t("egp")}`).join(" · ")}</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("aic.title")}>
          <table className="data-table">
            <thead><tr><th scope="col">{t("disc.student")}</th><th scope="col">{t("aic.cost")}</th><th scope="col">{t("kd.lessons")}</th><th scope="col">{t("kd.questions")}</th></tr></thead>
            <tbody>{d.students.map((s) => (
              <tr key={s.id}><td dir="auto">{s.name || "—"}<br /><span className="muted small-text" dir="ltr">{s.email}</span></td>
                <td>{n(s.egp)} {t("egp")}</td>
                <td><bdi dir="ltr">{s.quota?.used?.lesson} / {s.quota?.max?.lesson}</bdi></td><td><bdi dir="ltr">{s.quota?.used?.question} / {s.quota?.max?.question}</bdi></td></tr>))}
            </tbody>
          </table>
        </div>
      </>}
    </section>
  );
}
