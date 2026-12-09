import { useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";

/** "Share our video post, get a discount": upload a screenshot of the shared post; the admin approves. */
export default function ShareDiscount({ info, onChanged }) {
  useLang();
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const claim = info?.share_claim;
  if (!info?.share_discount) return null;

  async function send(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await api.shareClaim(file, url.trim()); onChanged?.(); }
    catch (e2) { setErr(errorText(e2)); }
    finally { setBusy(false); }
  }

  return (
    <div className="share-box">
      <h3>📣 {t("share2.title", { n: info.share_discount })}</h3>
      {claim?.status === "pending" ? <p className="muted">◷ {t("share2.pending")}</p>
        : claim?.status === "approved" ? <p className="ok">✓ {t("share2.approved", { n: info.share_discount })}</p>
        : (
          <form onSubmit={send} className="share-form">
            {claim?.status === "rejected" && <p className="err">{t("share2.rejected", { reason: claim.reject_reason || "" })}</p>}
            <ol className="small-text">
              <li>{info.share_post_url ? <a href={info.share_post_url} target="_blank" rel="noopener noreferrer">{t("share2.step1_link")}</a> : t("share2.step1")}</li>
              <li>{t("share2.step2")}</li>
            </ol>
            <label>{t("share2.shot")}<input type="file" required accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
            <label>{t("share2.url")}<input type="url" dir="ltr" maxLength={300} placeholder="https://facebook.com/…" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
            <button className="ghost" disabled={busy || !file}>{busy ? t("auth.wait") : t("share2.send")}</button>
            {err && <p role="alert" className="err">{err}</p>}
          </form>
        )}
    </div>
  );
}
