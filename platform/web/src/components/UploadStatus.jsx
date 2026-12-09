import { useEffect, useState } from "react";
import { bg } from "../lib/bgupload.js";
import { t, useLang } from "../lib/i18n.js";

/** A thin strip under the header while lectures/books upload, on every page. */
export default function UploadStatus({ onOpenDoc }) {
  useLang();
  const [jobs, setJobs] = useState(new Map());
  useEffect(() => bg.subscribe(setJobs), []);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const list = [...jobs.values()];
  if (!list.length) return null;
  return (
    <div className="upload-status" role="status" aria-live="polite">
      {list.map((j) => (
        <div key={j.id} className={`up-job ${j.state}`}>
          <span aria-hidden="true">{j.state === "error" ? "⚠" : j.state === "done" ? "✓" : "📚"}</span>
          <span className="up-job-text" dir="auto">
            <b>{t(j.state === "reading" ? "up.bg_title" : j.state === "done" ? "up.done_title" : "up.fail_title", { title: j.title })}</b>{" "}
            {j.state === "reading" ? (j.total ? t("up.page_of", { n: j.n, total: j.total }) : t("subj.upload.progress")) : j.state === "error" ? j.message : ""}
            {j.state === "reading" && <span className="muted small-text"> · {t("up.bg_more")}</span>}
            {j.state === "done" && j.message && <span className="muted small-text"> · {j.message}</span>}
          </span>
          {j.state === "reading" && <span className="up-mini" aria-hidden="true"><span style={{ width: `${Math.round(j.p * 100)}%` }} /></span>}
          {j.docId && !hash.includes(j.docId) && <button className="primary small" onClick={() => onOpenDoc(j.docId)}>{t("up.open")}</button>}
          {j.docId && hash.includes(j.docId) && j.state === "done" && <span className="muted small-text">{t("up.here")}</span>}
          {j.state !== "reading" && <button className="ghost small" onClick={() => bg.dismiss(j.id)}>{t("up.dismiss")}</button>}
        </div>
      ))}
    </div>
  );
}
