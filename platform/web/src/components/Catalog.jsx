import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

const FIT = 6;   // same university and faculty (score: university 4 + faculty 2 + year 1)
const SHOW = 6;

/** Home: ready-made subjects. Lectures are already uploaded, so a student starts with one tap, no upload. */
export default function Catalog({ onOpenSubject }) {
  useLang();
  const [items, setItems] = useState(null);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => { api.catalogCourses().then(setItems).catch(() => setItems([])); }, []);
  if (!items?.length) return null;   // nothing published yet: the section stays out of the way

  const fit = items.filter((c) => c.score >= FIT);
  const needle = q.trim().toLowerCase();
  const pool = all || !fit.length ? items : fit;
  const list = needle ? pool.filter((c) => `${c.name} ${c.university} ${c.faculty}`.toLowerCase().includes(needle)) : pool;
  const shown = all ? list : list.slice(0, SHOW);

  async function start(c) {
    if (c.subject_id) { onOpenSubject(c.subject_id); return; }
    setBusy(c.id); setErr("");
    try { onOpenSubject(await api.joinCatalogCourse(c.id)); }
    catch (e) { setErr(errorText(e)); setBusy(null); }
  }

  return (
    <section className="catalog" aria-labelledby="cat-title">
      <div className="section-head">
        <h2 id="cat-title">📚 {fit.length ? t("cat.title_fit") : t("cat.title")}</h2>
        {(items.length > SHOW || fit.length < items.length) && (
          <button className="link small-text" onClick={() => setAll(!all)} aria-expanded={all}>{all ? t("cat.less") : t("cat.all", { n: items.length })}</button>
        )}
      </div>
      <p className="muted small-text">ⓘ {t("cat.lead")}</p>
      {all && (
        <>
          <input id="cat-q" type="search" aria-label={t("cat.search")} className="catalog-search" placeholder={t("cat.search")} value={q} onChange={(e) => setQ(e.target.value)} dir="auto" />
        </>
      )}
      {shown.length === 0 ? <p className="muted">{t("cat.none")}</p> : (
        <ul className="subject-grid">
          {shown.map((c) => (
            <li key={c.id}>
              <button className="subject-card" onClick={() => start(c)} disabled={busy === c.id} aria-busy={busy === c.id}>
                <strong dir="auto">{c.name}</strong>
                <span className="muted small-text" dir="auto">{c.university} · {c.faculty}{c.study_year ? ` · ${t("home.year", { year: c.study_year })}` : ""}</span>
                <span className="muted small-text">{t("cat.lectures", { n: c.lectures })}</span>
                <span className={`chip ${c.subject_id ? "ok" : "warn"}`}>{c.subject_id ? `✓ ${t("cat.added")}` : `＋ ${busy === c.id ? t("loading") : t("cat.start")}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {err && <p role="alert" className="err">{err}</p>}
    </section>
  );
}
