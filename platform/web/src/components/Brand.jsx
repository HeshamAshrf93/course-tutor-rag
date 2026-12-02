import { getLang, setLang, t, useLang } from "../lib/i18n.js";

/** Mo3ed logo: teal graduation cap with a play mark + wordmark (from the chosen design). */
export function Logo({ small = false }) {
  return (
    <span className={small ? "logo small" : "logo"} dir="ltr">
      <svg viewBox="0 0 48 40" aria-hidden="true" className="logo-mark">
        <path d="M24 3 2 13l22 10 22-10Z" fill="var(--primary)" />
        <path d="M10 18v10c0 4 6.5 8 14 8s14-4 14-8V18l-14 6.4Z" fill="var(--primary-dark)" />
        <path d="m21 24.5 7 4-7 4Z" fill="#fff" transform="translate(0 -3)" />
        <path d="M44 14v11" stroke="var(--primary)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="44" cy="27" r="2.4" fill="var(--accent)" />
      </svg>
      <span className="logo-word">Mo<span className="logo-3">3</span>ed</span>
    </span>
  );
}

export function LangSwitch() {
  useLang();
  const lang = getLang();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang.switch")}>
      <button type="button" aria-pressed={lang === "ar"} onClick={() => setLang("ar")} lang="ar">عربي</button>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")} lang="en">English</button>
    </div>
  );
}
