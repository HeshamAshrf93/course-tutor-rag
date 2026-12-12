import { useEffect, useState } from "react";
import { api, DEMO, errorText } from "../lib/api.js";
import { DEVICE_CODES } from "../lib/device.js";
import { startGuest } from "../lib/guest.js";
import { DASHBOARD } from "../lib/host.js";
import { t, useLang } from "../lib/i18n.js";
import { LangSwitch, Logo } from "./Brand.jsx";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path fill="#fff" d="M13.3 24v-8.4h2.8l.4-3.3h-3.2v-2.1c0-.9.3-1.6 1.6-1.6h1.7V5.7a23 23 0 0 0-2.5-.1c-2.5 0-4.2 1.5-4.2 4.3v2.4H7.1v3.3h2.8V24Z" />
    </svg>
  );
}

/** Sign in / sign up / forgot password / set new password, plus the device notices. */
export default function Auth({ notice = null, recovery = false, onRecovered }) {
  useLang();
  const [view, setView] = useState(recovery ? "reset" : "signin"); // signin | signup | forgot | reset
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [providers, setProviders] = useState([]);
  useEffect(() => { api.authProviders().then(setProviders).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => { if (recovery) setView("reset"); }, [recovery]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (view === "signup") {
        const r = await api.signUp(email.trim(), password);
        if (r.needsConfirm) setMsg({ ok: true, text: t("auth.confirm_sent") });
      } else if (view === "signin") {
        await api.signIn(email.trim(), password);
      } else if (view === "forgot") {
        await api.resetPassword(email.trim());
        setMsg({ ok: true, text: t("auth.reset_sent") });
      } else if (view === "reset") {
        await api.updatePassword(password);
        setMsg({ ok: true, text: t("auth.reset_done") });
        onRecovered?.();
      }
    } catch (err) {
      const m = String(err?.message || "");
      setMsg({
        ok: false,
        text: DEVICE_CODES.includes(m) ? errorText(m)
          : m.includes("Invalid login") ? t("auth.bad_login")
          : m.includes("registered") ? t("auth.exists")
          : t("auth.error"),
      });
    } finally { setBusy(false); }
  }

  async function social(provider) {
    setMsg(null);
    try { await api.oauth(provider); }
    catch (err) { setMsg({ ok: false, text: err?.message === "oauth_demo" ? t("auth.oauth_demo") : t("auth.error") }); }
  }

  const passwordField = (
    <label>{t("auth.password")}
      <span className="field">
        <input type={show ? "text" : "password"} required minLength={8} value={password} dir="ltr"
          autoComplete={view === "signin" ? "current-password" : "new-password"}
          placeholder={t("auth.password.ph")} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
        <button type="button" className="field-btn" onClick={() => setShow(!show)} aria-pressed={show}>
          {show ? t("auth.hide") : t("auth.show")}
        </button>
      </span>
      {view !== "signin" && <span id="pw-hint" className="hint">{t("auth.password.hint")}</span>}
    </label>
  );

  return (
    <div className="auth-page">
      <header className="auth-top">
        <Logo />
        <LangSwitch />
      </header>
      <div className="auth-grid">

        <main className="auth-main" id="main" tabIndex={-1}>
          {notice ? (
            <section className="notice-card" role="alert">
              <h1>{t(`device.${notice}.title`)}</h1>
              <p>{t(`device.${notice}`)}</p>
            </section>
          ) : null}

          {view === "signin" || view === "signup" ? (
            <>
              <span className="badge-free">✦ {t("auth.badge")}</span>
              <h1 className="auth-title">{t("auth.title")}</h1>
              <p className="auth-lead">{t("auth.lead")}</p>

              {providers.length > 0 && <>
                <div className="social">
                  {providers.includes("google") && <button type="button" className="social-btn" onClick={() => social("google")}><GoogleIcon /> {t("auth.google")}</button>}
                  {providers.includes("facebook") && <button type="button" className="social-btn" onClick={() => social("facebook")}><FacebookIcon /> {t("auth.facebook")}</button>}
                </div>
                <div className="divider"><span>{t("auth.or")}</span></div>
              </>}

              <div className="tabs-2" role="tablist">
                <button type="button" role="tab" aria-selected={view === "signin"} onClick={() => { setView("signin"); setMsg(null); }}>{t("auth.tab.signin")}</button>
                <button type="button" role="tab" aria-selected={view === "signup"} onClick={() => { setView("signup"); setMsg(null); }}>{t("auth.tab.signup")}</button>
              </div>

              <form className="auth-form" onSubmit={submit} noValidate>
                {DEMO && <p className="hint">{t("auth.demo")}</p>}
                <label>{t("auth.email")}
                  <input type="email" autoComplete="email" required value={email} dir="ltr"
                    placeholder={t("auth.email.ph")} onChange={(e) => setEmail(e.target.value)} />
                </label>
                {passwordField}
                {view === "signin" && (
                  <button type="button" className="link start" onClick={() => { setView("forgot"); setMsg(null); }}>{t("auth.forgot")}</button>
                )}
                <button className="primary big" disabled={busy || !email || password.length < 8}>
                  {busy ? t("auth.wait") : view === "signin" ? t("auth.submit.signin") : t("auth.submit.signup")}
                </button>
                {msg && <p role="status" className={msg.ok ? "ok" : "err"}>{msg.text}</p>}
              </form>
              <div className="guest-entry">
                <div className="divider"><span>{t("auth.or")}</span></div>
                <button type="button" className="social-btn guest-btn" onClick={startGuest}>👀 {t(DASHBOARD ? "guest.try_dash" : "guest.try")}</button>
                <p className="hint">{t("guest.note")}</p>
              </div>
            </>
          ) : (
            <form className="auth-form" onSubmit={submit} noValidate>
              <h1 className="auth-title small">{view === "forgot" ? t("auth.forgot_title") : t("auth.reset_title")}</h1>
              {view === "forgot" ? (
                <>
                  <p className="auth-lead">{t("auth.forgot_lead")}</p>
                  <label>{t("auth.email")}
                    <input type="email" autoComplete="email" required value={email} dir="ltr"
                      placeholder={t("auth.email.ph")} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <button className="primary big" disabled={busy || !email}>{busy ? t("auth.wait") : t("auth.forgot_send")}</button>
                </>
              ) : (
                <>
                  {passwordField}
                  <button className="primary big" disabled={busy || password.length < 8}>{busy ? t("auth.wait") : t("auth.reset_save")}</button>
                </>
              )}
              {msg && <p role="status" className={msg.ok ? "ok" : "err"}>{msg.text}</p>}
              <button type="button" className="link" onClick={() => { setView("signin"); setMsg(null); }}>{t("auth.back")}</button>
            </form>
          )}

          <p className="ai-note">ⓘ {t("auth.ai_note")}</p>
        </main>
        <figure className="auth-hero">
          <img src="/img/hero.webp" alt="" width="586" height="880" />
        </figure>
      </div>
      <footer className="auth-footer">
        <a href="#/terms">{t("footer.terms")}</a><a href="#/privacy">{t("footer.privacy")}</a><a href="#/privacy">{t("footer.ai")}</a><a href="mailto:heshamashrf28@gmail.com">{t("footer.contact")}</a>
      </footer>
    </div>
  );
}
