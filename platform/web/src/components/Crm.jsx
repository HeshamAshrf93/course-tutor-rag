import { useEffect, useMemo, useRef, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { getLang, t, useLang } from "../lib/i18n.js";
import { waLink, waNumber } from "../lib/phone.js";
import { messageFor } from "../lib/segments.js";
import Icon from "./Icons.jsx";

/** Stages, in the order a student moves through them. The server works the stage out from activity and payments. */
export const STAGES = ["new", "trial", "trial_ending", "trial_over", "paid", "expired"];

const today = () => new Date().toLocaleDateString("en-CA");   // YYYY-MM-DD, local

function csv(rows) {
  const head = ["name", "email", "phone", "university", "faculty", "year", "stage", "subjects_paid", "lectures", "parts", "questions", "tags", "follow_up", "follow_up_note", "last_seen", "joined"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((r) => [r.name, r.email, r.phone, r.university, r.faculty, r.study_year, t(`crm.stage.${r.stage}`), r.paid, r.docs, r.parts, r.questions,
    (r.tags || []).join(" | "), r.follow_up_at, r.follow_up_note, r.last_seen ? new Date(r.last_seen).toISOString() : "", new Date(r.created_at).toISOString().slice(0, 10)].map(esc).join(","));
  // BOM so Excel opens the Arabic correctly.
  const blob = new Blob(["﻿" + [head.join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mo3ed-students-${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Student CRM: stages board or table, filters, follow-ups due, notes/tags/phone per student, CSV export. */
export default function Crm({ rows, err, reload: load, onOpen }) {
  useLang();
  const [view, setView] = useState("board");
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("");
  const [uni, setUni] = useState("");
  const [year, setYear] = useState("");
  const [tag, setTag] = useState("");
  const [sel, setSel] = useState(null);
  const locale = getLang() === "ar" ? "ar-EG" : "en-GB";


  const unis = useMemo(() => [...new Set((rows ?? []).map((r) => r.university).filter(Boolean))].sort(), [rows]);
  const tags = useMemo(() => [...new Set((rows ?? []).flatMap((r) => r.tags || []))].sort(), [rows]);
  const shown = useMemo(() => (rows ?? []).filter((r) => {
    if (stage && r.stage !== stage) return false;
    if (uni && r.university !== uni) return false;
    if (year && String(r.study_year) !== year) return false;
    if (tag && !(r.tags || []).includes(tag)) return false;
    if (q) {
      const hay = `${r.name} ${r.email} ${r.university} ${r.faculty} ${r.phone} ${(r.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  }), [rows, q, stage, uni, year, tag]);
  const due = (rows ?? []).filter((r) => r.follow_up_at && r.follow_up_at <= today());
  const ago = (d) => (d ? new Date(d).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }) : "—");

  return (
    <section className="card" id="students" aria-labelledby="crm-h">
      <h2 id="crm-h" className="card-title"><Icon name="users" /> {t("crm.title")} {rows && <span className="chip">{t("stl.total", { n: rows.length })}</span>}</h2>
      {err && <p className="err" role="status">{err}</p>}
      {!rows ? (!err && <p className="muted">{t("loading")}</p>) : (
        <>
          {due.length > 0 && (
            <div className="banner warn crm-due" role="region" aria-label={t("crm.due")}>
              <strong><Icon name="bell" size={18} /> {t("crm.due_n", { n: due.length })}</strong>
              <ul>{due.map((r) => (
                <li key={r.id}><button className="link" onClick={() => setSel(r)}>{r.name || r.email}</button>{r.follow_up_note ? ` · ${r.follow_up_note}` : ""} <span className="muted small-text">({r.follow_up_at})</span></li>))}
              </ul>
            </div>
          )}

          <div className="crm-tools">
            <label className="sr" htmlFor="crm-q">{t("stl.ph")}</label>
            <input id="crm-q" type="search" placeholder={t("crm.search")} value={q} onChange={(e) => setQ(e.target.value)} />
            <label className="select-wrap"><span className="sr">{t("crm.f_stage")}</span>
              <select value={stage} onChange={(e) => setStage(e.target.value)}><option value="">{t("crm.f_stage")}</option>{STAGES.map((s) => <option key={s} value={s}>{t(`crm.stage.${s}`)}</option>)}</select></label>
            <label className="select-wrap"><span className="sr">{t("crm.f_uni")}</span>
              <select value={uni} onChange={(e) => setUni(e.target.value)}><option value="">{t("crm.f_uni")}</option>{unis.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
            <label className="select-wrap"><span className="sr">{t("crm.f_year")}</span>
              <select value={year} onChange={(e) => setYear(e.target.value)}><option value="">{t("crm.f_year")}</option>{[1, 2, 3, 4, 5, 6, 7].map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
            {tags.length > 0 && <label className="select-wrap"><span className="sr">{t("crm.f_tag")}</span>
              <select value={tag} onChange={(e) => setTag(e.target.value)}><option value="">{t("crm.f_tag")}</option>{tags.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>}
            <div className="seg" role="group" aria-label={t("crm.view")}>
              <button className={view === "board" ? "on" : ""} aria-pressed={view === "board"} onClick={() => setView("board")}>{t("crm.board")}</button>
              <button className={view === "table" ? "on" : ""} aria-pressed={view === "table"} onClick={() => setView("table")}>{t("crm.table")}</button>
            </div>
            <button className="ghost" onClick={() => csv(shown)}>⬇ {t("crm.export")}</button>
          </div>
          <p className="muted small-text" aria-live="polite">{t("crm.showing", { n: shown.length })}</p>

          {view === "board" ? (
            <div className="crm-board">
              {STAGES.map((s) => {
                const list = shown.filter((r) => r.stage === s);
                return (
                  <section key={s} className={`crm-col st-${s}`} aria-label={t(`crm.stage.${s}`)}>
                    <h3>{t(`crm.stage.${s}`)} <span className="chip">{list.length}</span></h3>
                    <p className="muted small-text">{t(`crm.hint.${s}`)}</p>
                    <ul>{list.map((r) => (
                      <li key={r.id}>
                        <button className="crm-card" onClick={() => setSel(r)}>
                          <strong dir="auto">{r.name || r.email}</strong>
                          <span className="muted small-text" dir="auto">{r.university || t("crm.no_profile")}{r.study_year ? ` · ${r.study_year}` : ""}</span>
                          <span className="small-text">📄 {r.docs} · 📘 {r.parts} · ❓ {r.questions}</span>
                          <span className={`small-text ${waNumber(r.phone) ? "muted" : "err"}`}>{waNumber(r.phone) ? (r.contacted_at ? t("crm.last_contact", { d: new Date(r.contacted_at).toLocaleDateString(locale) }) : t("crm.has_phone")) : t("crm.without_phone")}</span>
                          {(r.tags || []).length > 0 && <span className="crm-tags">{r.tags.map((x) => <span key={x} className="chip">{x}</span>)}</span>}
                          {r.follow_up_at && <span className={`small-text ${r.follow_up_at <= today() ? "err" : "muted"}`}>⏰ {r.follow_up_at}</span>}
                        </button>
                      </li>))}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t("crm.title")}>
              <table className="data-table">
                <thead><tr><th>{t("stl.name")}</th><th>{t("stl.email")}</th><th>{t("stl.uni")}</th><th>{t("stl.year")}</th><th>{t("crm.stage_col")}</th><th>{t("stl.docs")}</th><th>{t("stl.parts")}</th><th>{t("stl.questions")}</th><th>{t("crm.tags")}</th><th>{t("stl.last")}</th><th>{t("stl.joined")}</th><th><span className="sr">{t("stl.details")}</span></th></tr></thead>
                <tbody>{shown.map((r) => (
                  <tr key={r.id}>
                    <td dir="auto">{r.name || "—"}</td>
                    <td dir="ltr">{r.email}</td>
                    <td dir="auto">{r.university ? `${r.university} · ${r.faculty}` : <span className="muted">{t("crm.no_profile")}</span>}</td>
                    <td>{r.study_year ?? "—"}</td>
                    <td><span className={`chip st-${r.stage}`}>{t(`crm.stage.${r.stage}`)}</span></td>
                    <td>{r.docs}</td><td>{r.parts}</td><td>{r.questions}</td>
                    <td>{(r.tags || []).join("، ") || "—"}</td>
                    <td className="small-text">{ago(r.last_seen)}</td>
                    <td className="small-text">{new Date(r.created_at).toLocaleDateString(locale)}</td>
                    <td><button className="ghost small" onClick={() => setSel(r)}>{t("stl.details")}</button></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {sel && <StudentPanel r={sel} locale={locale} onClose={() => setSel(null)} onSaved={load} onDevices={() => { onOpen?.(sel.email); setSel(null); setTimeout(() => document.getElementById("students-tools")?.scrollIntoView({ behavior: "smooth" }), 50); }} />}
    </section>
  );
}

/** One student: what they did, contact buttons with a ready message, phone/tags/follow-up, and notes. */
function StudentPanel({ r, locale, onClose, onSaved, onDevices }) {
  useLang();
  const ref = useRef(null);
  const [phone, setPhone] = useState(r.phone || "");
  const [tags, setTags] = useState((r.tags || []).join("، "));
  const [fu, setFu] = useState(r.follow_up_at || "");
  const [fuNote, setFuNote] = useState(r.follow_up_note || "");
  const [notes, setNotes] = useState([]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { ref.current?.showModal?.(); api.adminCrmNotes(r.id).then(setNotes).catch(() => {}); }, [r.id]);
  const close = () => { ref.current?.close?.(); onClose(); };
  const [text, setText] = useState(() => messageFor(r));
  const wa = waNumber(phone);

  async function save(e) {
    e?.preventDefault();
    setBusy(true); setMsg("");
    try {
      await api.adminCrmSave(r.id, { phone, tags: tags.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean), follow_up_at: fu || null, follow_up_note: fuNote });
      setMsg(t("admin.done")); onSaved();
    } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  const logContact = () => api.adminCrmAddNote(r.id, `واتساب: ${text}`.slice(0, 1000)).then(() => api.adminCrmNotes(r.id)).then((x) => { setNotes(x); onSaved(); }).catch((err) => setMsg(errorText(err)));
  async function addNote(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy(true);
    try { await api.adminCrmAddNote(r.id, note.trim()); setNote(""); setNotes(await api.adminCrmNotes(r.id)); onSaved(); } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  async function delNote(id) {
    setBusy(true);
    try { await api.adminCrmDeleteNote(r.id, id); setNotes(await api.adminCrmNotes(r.id)); onSaved(); } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }

  return (
    <dialog ref={ref} className="crm-panel" aria-labelledby="crm-p-h" onClose={onClose} onCancel={onClose}>
      <div className="crm-panel-head">
        <h3 id="crm-p-h" dir="auto">{r.name || r.email}</h3>
        <button className="ghost small" onClick={close} aria-label={t("crm.close")}>✕</button>
      </div>
      <p className="muted" dir="auto"><span dir="ltr">{r.email}</span> · {r.university ? `${r.university} · ${r.faculty} · ${t("home.year", { year: r.study_year })}` : t("crm.no_profile")}</p>
      <p><span className={`chip st-${r.stage}`}>{t(`crm.stage.${r.stage}`)}</span>{" "}
        <span className="muted small-text">{r.stage === "trial" || r.stage === "trial_ending" || r.stage === "new" ? t("crm.trial_ends", { d: new Date(r.trial_ends).toLocaleDateString(locale) }) : ""}</span></p>
      <p className="small-text">📄 {t("stl.docs")}: {r.docs} · 📘 {t("stl.parts")}: {r.parts} · ❓ {t("stl.questions")}: {r.questions} · 💳 {t("stl.paid")}: {r.paid}</p>
      <p className="muted small-text">{t("stl.last")}: {r.last_seen ? new Date(r.last_seen).toLocaleString(locale) : "—"} · {t("stl.joined")}: {new Date(r.created_at).toLocaleDateString(locale)}</p>

      <h4>{t("crm.contact")}</h4>
      <label className="sr" htmlFor="crm-text">{t("send.msg")}</label>
      <textarea id="crm-text" className="crm-msg" rows={4} dir="auto" value={text} onChange={(e) => setText(e.target.value)} />
      {r.contacted_at && <p className="muted small-text">{t("crm.last_contact", { d: new Date(r.contacted_at).toLocaleDateString(locale) })}</p>}
      <div className="admin-actions">
        {wa ? <a className="primary btn" href={waLink(phone, text)} target="_blank" rel="noopener noreferrer" onClick={logContact}>{t("crm.whatsapp")}</a>
          : <span className={phone.trim() ? "err small-text" : "muted small-text"}>{t(phone.trim() ? "crm.bad_phone" : "crm.no_phone")}</span>}
        <a className="ghost btn" href={`mailto:${r.email}?subject=${encodeURIComponent(t("crm.mail_subject"))}&body=${encodeURIComponent(text)}`}>{t("crm.email")}</a>
        <button className="ghost" onClick={() => navigator.clipboard?.writeText(text).then(() => setMsg(t("crm.copied")))}>{t("crm.copy")}</button>
        <button className="ghost" onClick={onDevices}>{t("admin.devices")}</button>
      </div>

      <form className="crm-form" onSubmit={save}>
        <label>{t("crm.phone")}<input type="tel" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" /></label>
        <label>{t("crm.tags")}<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder={t("crm.tags_ph")} /></label>
        <label>{t("crm.follow_up")}<input type="date" value={fu} onChange={(e) => setFu(e.target.value)} /></label>
        <label>{t("crm.follow_note")}<input value={fuNote} maxLength={300} onChange={(e) => setFuNote(e.target.value)} placeholder={t("crm.follow_ph")} /></label>
        <div className="admin-actions">
          <button className="primary" disabled={busy}>{t("crm.save")}</button>
          {fu && <button type="button" className="ghost" disabled={busy} onClick={() => { setFu(""); setFuNote(""); }}>{t("crm.clear_follow")}</button>}
        </div>
      </form>

      <h4>{t("crm.notes")}</h4>
      <form className="row-form" onSubmit={addNote}>
        <label className="sr" htmlFor="crm-note">{t("crm.note_ph")}</label>
        <input id="crm-note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder={t("crm.note_ph")} />
        <button className="primary" disabled={busy || !note.trim()}>{t("crm.add")}</button>
      </form>
      {notes.length === 0 ? <p className="muted small-text">{t("crm.no_notes")}</p> : (
        <ul className="crm-notes">{notes.map((n) => (
          <li key={n.id}><span dir="auto">{n.body}</span> <span className="muted small-text">{new Date(n.created_at).toLocaleString(locale)}</span>
            <button className="ghost small" disabled={busy} onClick={() => delNote(n.id)} aria-label={t("crm.delete_note")}>✕</button></li>))}
        </ul>)}
      <p role="status" className="ok">{msg}</p>
    </dialog>
  );
}
