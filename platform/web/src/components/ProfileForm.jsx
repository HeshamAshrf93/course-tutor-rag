import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import { FACULTIES, OTHER, UNIVERSITIES, allUniversities } from "../lib/places.js";

/** Small round photo of the student (their upload, else their Google photo, else initials). */
export function StudentPhoto({ profile, size = 96 }) {
  const [url, setUrl] = useState(null);
  useEffect(() => { let on = true; api.avatarUrl(profile).then((u) => on && setUrl(u)).catch(() => {}); return () => { on = false; }; }, [profile?.avatar_path]);
  const initials = (profile?.full_name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
  return url
    ? <img src={url} alt="" className="student-photo" width={size} height={size} style={{ width: size, height: size }} referrerPolicy="no-referrer" />
    : <span className="student-photo initials" style={{ width: size, height: size, fontSize: size / 2.6 }} aria-hidden="true">{initials}</span>;
}

async function toSquareJpeg(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bmp.width, bmp.height), out = 320;
  const c = document.createElement("canvas"); c.width = out; c.height = out;
  c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  bmp.close?.();
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
}

/** Name, university, faculty, year and photo. Used for onboarding and for editing the profile later. */
/** Egyptian mobile → 01xxxxxxxxx (accepts Arabic digits, spaces, +20). Empty string if it isn't a valid number. */
export function normPhone(v) {
  const d = String(v || "").replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/\D/g, "");
  const local = d.startsWith("20") ? `0${d.slice(2)}` : d;
  return /^01[0125]\d{8}$/.test(local) ? local : "";
}

export default function ProfileForm({ initial, title, lead, submitLabel, onSaved, note }) {
  useLang();
  const unis = allUniversities();
  const pick = (v, list) => (!v ? "" : list.includes(v) ? v : OTHER);
  const [f, setF] = useState({
    full_name: initial?.full_name ?? "", study_year: initial?.study_year ?? 0, phone: initial?.phone ?? "",
    uni: pick(initial?.university, unis), uniOther: initial?.university && !unis.includes(initial.university) ? initial.university : "",
    fac: pick(initial?.faculty, FACULTIES), facOther: initial?.faculty && !FACULTIES.includes(initial.faculty) ? initial.faculty : "",
  });
  const [photo, setPhoto] = useState(null);          // { blob, url } chosen but not yet saved
  const [removePhoto, setRemovePhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const university = (f.uni === OTHER ? f.uniOther : f.uni).trim();
  const faculty = (f.fac === OTHER ? f.facOther : f.fac).trim();
  const phone = normPhone(f.phone);
  const valid = f.full_name.trim().length >= 2 && university.length >= 2 && faculty.length >= 2 && f.study_year > 0 && !!phone;
  const years = t("onb.years");

  async function choose(file) {
    if (!file) return;
    setMsg(null);
    if (!file.type.startsWith("image/")) { setMsg({ ok: false, text: t("err.bad_image") }); return; }
    try { const blob = await toSquareJpeg(file); setPhoto({ blob, url: URL.createObjectURL(blob) }); setRemovePhoto(false); }
    catch { setMsg({ ok: false, text: t("err.bad_image") }); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const p = { full_name: f.full_name.trim(), university, faculty, study_year: f.study_year, phone };
      await api.saveProfile(p);
      let avatar_path = initial?.avatar_path ?? null;
      if (photo) avatar_path = await api.uploadAvatar(photo.blob, initial?.avatar_path);
      else if (removePhoto) { await api.removeAvatar(initial?.avatar_path); avatar_path = null; }
      setMsg({ ok: true, text: t("prof.saved") });
      onSaved({ ...initial, ...p, avatar_path });
    } catch { setMsg({ ok: false, text: t("onb.error") }); }
    finally { setBusy(false); }
  }

  const preview = removePhoto ? { full_name: f.full_name } : photo ? null : { ...initial, full_name: f.full_name || initial?.full_name };
  return (
    <form className="card form-card" onSubmit={submit}>
      <h1 className="h-underline">{title}</h1>
      {lead && <p className="muted">{lead}</p>}

      <div className="photo-row">
        {photo ? <img src={photo.url} alt="" className="student-photo" width="88" height="88" /> : <StudentPhoto profile={preview} size={88} />}
        <div className="photo-actions">
          <label className="file-btn ghost">📷 {t("prof.photo_pick")}
            <input type="file" accept="image/*" onChange={(e) => choose(e.target.files?.[0])} />
          </label>
          {(photo || (initial?.avatar_path && !removePhoto)) && (
            <button type="button" className="link" onClick={() => { setPhoto(null); setRemovePhoto(!!initial?.avatar_path); }}>{t("prof.photo_remove")}</button>
          )}
          <span className="hint">{t("prof.photo_hint")}</span>
        </div>
      </div>

      <label>{t("onb.name")}<input autoComplete="name" required maxLength={80} value={f.full_name} onChange={set("full_name")} /></label>

      <label>{t("onb.phone")}
        <input type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required maxLength={20} placeholder="01xxxxxxxxx" value={f.phone} onChange={set("phone")}
          aria-invalid={!!f.phone && !phone} aria-describedby="phone-hint" />
        <span id="phone-hint" className="hint">{f.phone && !phone ? t("onb.phone_bad") : t("onb.phone_hint")}</span>
      </label>

      <label>{t("onb.university")}
        <select required value={f.uni} onChange={set("uni")}>
          <option value="" disabled>{t("prof.choose")}</option>
          <optgroup label={t("prof.unis_public")}>{UNIVERSITIES.public.map((u) => <option key={u}>{u}</option>)}</optgroup>
          <optgroup label={t("prof.unis_national")}>{UNIVERSITIES.national.map((u) => <option key={u}>{u}</option>)}</optgroup>
          <optgroup label={t("prof.unis_private")}>{UNIVERSITIES.private.map((u) => <option key={u}>{u}</option>)}</optgroup>
          <option value={OTHER}>{t("prof.other")}</option>
        </select>
      </label>
      {f.uni === OTHER && <label>{t("prof.uni_other")}<input required maxLength={120} value={f.uniOther} onChange={set("uniOther")} dir="auto" /></label>}

      <label>{t("onb.faculty")}
        <select required value={f.fac} onChange={set("fac")}>
          <option value="" disabled>{t("prof.choose")}</option>
          {FACULTIES.map((x) => <option key={x}>{x}</option>)}
          <option value={OTHER}>{t("prof.other")}</option>
        </select>
      </label>
      {f.fac === OTHER && <label>{t("prof.fac_other")}<input required maxLength={120} value={f.facOther} onChange={set("facOther")} dir="auto" /></label>}

      <fieldset className="chips">
        <legend>{t("onb.year")}</legend>
        {years.slice(0, 5).map((y, i) => (
          <button type="button" key={y} className="chip-btn" aria-pressed={f.study_year === i + 1} onClick={() => setF({ ...f, study_year: i + 1 })}>{y}</button>
        ))}
      </fieldset>
      <button className="primary big" disabled={!valid || busy}>{busy ? t("auth.wait") : submitLabel}</button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "ok" : "err"}>{msg.text}</p>}
      {note && <p className="info-strip">ⓘ {note}</p>}
    </form>
  );
}
