import { useState } from "react";
import { api } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

const UNIS = ["جامعة القاهرة", "جامعة عين شمس", "جامعة الإسكندرية", "جامعة أسيوط", "جامعة سوهاج", "جامعة المنصورة", "جامعة حلوان", "جامعة بدر بأسيوط", "الأكاديمية العربية للعلوم والتكنولوجيا"];

export default function Onboarding({ onDone }) {
  useLang();
  const [f, setF] = useState({ full_name: "", university: "", faculty: "", study_year: 0 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.full_name.trim().length >= 2 && f.university.trim().length >= 2 && f.faculty.trim().length >= 2 && f.study_year > 0;
  const years = t("onb.years");

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const p = { full_name: f.full_name.trim(), university: f.university.trim(), faculty: f.faculty.trim(), study_year: f.study_year };
      await api.saveProfile(p);
      onDone(p);
    } catch { setErr(t("onb.error")); }
    finally { setBusy(false); }
  }

  return (
    <main className="narrow" id="main" tabIndex={-1}>
      <form className="card form-card" onSubmit={submit}>
        <h1 className="h-underline">{t("onb.title")}</h1>
        <p className="muted">{t("onb.lead")}</p>
        <label>{t("onb.name")}<input autoComplete="name" required maxLength={80} value={f.full_name} onChange={set("full_name")} /></label>
        <label>{t("onb.university")}<input required maxLength={120} list="unis" value={f.university} onChange={set("university")} /></label>
        <datalist id="unis">{UNIS.map((u) => <option key={u} value={u} />)}</datalist>
        <label>{t("onb.faculty")}<input required maxLength={120} value={f.faculty} onChange={set("faculty")} placeholder={t("onb.faculty.ph")} /></label>
        <fieldset className="chips">
          <legend>{t("onb.year")}</legend>
          {years.slice(0, 5).map((y, i) => (
            <button type="button" key={y} className="chip-btn" aria-pressed={f.study_year === i + 1} onClick={() => setF({ ...f, study_year: i + 1 })}>{y}</button>
          ))}
        </fieldset>
        <button className="primary big" disabled={!valid || busy}>{busy ? t("auth.wait") : `${t("onb.go")}`}</button>
        {err && <p role="alert" className="err">{err}</p>}
        <p className="info-strip">ⓘ {t("onb.note")}</p>
      </form>
    </main>
  );
}
