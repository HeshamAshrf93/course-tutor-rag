import { useEffect, useRef, useState } from "react";
import { t, useLang } from "../lib/i18n.js";
import { LangSwitch } from "./Brand.jsx";
import { StudentPhoto } from "./ProfileForm.jsx";

/** One button for everything about the account, so the header stays a single row on phones. */
export default function AccountMenu({ profile, links, signOutLabel, onSignOut }) {
  useLang();
  const [open, setOpen] = useState(false);
  const box = useRef(null), btn = useRef(null);
  useEffect(() => {
    if (!open) return;
    const out = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    const nav = () => setOpen(false);
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", esc); addEventListener("hashchange", nav);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); removeEventListener("hashchange", nav); };
  }, [open]);
  return (
    <div className="acct" ref={box}>
      <button ref={btn} type="button" className="acct-btn" aria-expanded={open} aria-controls="acct-panel" aria-label={t("nav.account")} onClick={() => setOpen(!open)}>
        <StudentPhoto profile={profile} size={38} />
      </button>
      {open && (
        <div className="acct-panel" id="acct-panel">
          <p className="acct-name" dir="auto">{profile.full_name}</p>
          {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          <LangSwitch />
          <button type="button" className="acct-out" onClick={onSignOut}>{signOutLabel}</button>
        </div>
      )}
    </div>
  );
}
