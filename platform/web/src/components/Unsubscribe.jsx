import { useState } from "react";
import { api, errorText } from "../lib/api.js";
import { t, useLang } from "../lib/i18n.js";
import { Logo } from "./Brand.jsx";

/** Opened from the link in an email, with no login. Needs a click, because mail scanners open links by themselves. */
export default function Unsubscribe({ token, onHome }) {
  useLang();
  const [state, setState] = useState("ask");
  const [err, setErr] = useState("");
  async function stop() {
    setState("busy"); setErr("");
    try { await api.emailUnsubscribe(token); setState("done"); } catch (e) { setErr(errorText(e)); setState("ask"); }
  }
  return (
    <main className="wide" id="main" tabIndex={-1}>
      <Logo small />
      <section className="card" aria-labelledby="un-h">
        <h1 id="un-h" className="card-title">{t(state === "done" ? "un.done" : "un.title")}</h1>
        <p className="muted" role="status">{t(state === "done" ? "un.done_lead" : "un.lead")}</p>
        {err && <p className="err" role="alert">{err}</p>}
        {state === "done" ? <button className="ghost" onClick={onHome}>{t("un.home")}</button>
          : <button className="primary" onClick={stop} disabled={state === "busy"}>{t("un.btn")}</button>}
      </section>
    </main>
  );
}
