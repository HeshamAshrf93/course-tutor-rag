import { bidi } from "../lib/bidi.js";
import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";

/** "مُعيد فاكر عنك إيه": everything the tutor remembers about this student, with a way to erase one line or all of it. */
export default function Memory({ onBack, onOpenPart }) {
  useLang();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const load = () => api.memory().then(setRows).catch((e) => { setRows((r) => r ?? []); setErr(errorText(e)); });
  useEffect(() => { load(); }, []);

  async function erase(sectionId) {
    if (!sectionId && !confirm(t("mem.erase_all_confirm"))) return;
    setErr(""); setNote("");
    try {
      await api.forget(sectionId);
      setRows((r) => (sectionId ? r.filter((x) => x.section_id !== sectionId) : []));
      setNote(t(sectionId ? "mem.erased" : "mem.erased_all"));
      document.getElementById("main")?.focus();   // the button that had the focus is gone
    } catch (e) { setErr(errorText(e)); }
  }

  const subjects = [...new Map((rows ?? []).map((r) => [r.subject_id, r.subject])).entries()];
  const open = (rows ?? []).filter((r) => !r.fixed_at).length;
  return (
    <main className="wide narrow-main" id="main" tabIndex={-1}>
      <button className="ghost" onClick={onBack}>‹ {t("lesson.back")}</button>
      <h1 className="h-underline">🧠 {t("mem.title")}</h1>
      <p className="muted">{t("mem.lead")}</p>
      {err && <p className="err" role="alert">{err}</p>}
      <p role="status" className={note ? "ok" : "sr"}>{note}</p>
      {rows === null ? <p className="muted">{t("loading")}</p> : rows.length === 0 ? !err && <p className="banner ok">{t("mem.empty")}</p> : (
        <>
          <p><strong>{t("mem.count", { open, fixed: rows.length - open })}</strong></p>
          {subjects.map(([id, name]) => (
            <section key={id} className="card" aria-labelledby={`mem-${id}`}>
              <h2 id={`mem-${id}`} className="card-title"><bdi>{name}</bdi></h2>
              <ul className="mem-list">
                {rows.filter((r) => r.subject_id === id).map((r) => (
                  <li key={r.section_id} className={r.fixed_at ? "mem-row fixed" : "mem-row"}>
                    <p className="mem-head"><strong dir="auto">{r.heading || t("mem.part")}</strong>
                      <span className="mem-tag">{r.fixed_at ? `✓ ${t("mem.fixed")}` : t("mem.open")}</span></p>
                    <p dir="auto">{bidi(r.question)}</p>
                    <p><span className="muted">{t("mem.picked")}</span> <bdi>{bidi(r.picked)}</bdi></p>
                    <p><span className="muted">{t("mem.right")}</span> <bdi>{bidi(r.right_answer)}</bdi></p>
                    <p className="mem-foot"><span className="muted small-text">{formatDate(r.fixed_at ?? r.last_wrong_at)}</span>
                      {!r.fixed_at && r.document_id && <button className="ghost small" onClick={() => onOpenPart(r.document_id, r.idx)}>{t("mem.study")}</button>}
                      <button className="link" aria-label={`${t("mem.erase")}: ${r.heading || r.question}`} onClick={() => erase(r.section_id)}>{t("mem.erase")}</button></p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <button className="ghost" onClick={() => erase(null)}>{t("mem.erase_all")}</button>
          <p className="muted small-text">{t("mem.erase_note")}</p>
        </>
      )}
    </main>
  );
}
