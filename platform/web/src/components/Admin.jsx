import { useEffect, useState } from "react";
import { Assistant, Discounts, ExamBank, FraudBadge, ShareClaims, TermDates } from "./AdminGrowth.jsx";
import Evals from "./Evals.jsx";
import { api, errorText, GUEST } from "../lib/api.js";
import { getLang, t, useLang } from "../lib/i18n.js";
import { Funnel, LineChart, Meter } from "./Charts.jsx";
import Icon from "./Icons.jsx";

const TABS = ["submitted", "approved", "rejected"];
const RANGES = [7, 30, 90];
const MB = 1024 * 1024;
const n = (v) => (v == null ? "—" : Number(v).toLocaleString(undefined));
const egp = (v) => t("teach.egp", { n: n(v) });

function trend(cur, prev) {
  if (prev == null || cur == null) return null;
  if (!prev) return cur ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

function Kpi({ icon, label, value, delta, note }) {
  return (
    <div className="kpi">
      <div className="kpi-head"><span>{label}</span><Icon name={icon} /></div>
      <div className="kpi-value">{value}</div>
      {delta != null && <span className={`delta ${delta >= 0 ? "up" : "down"}`}>{delta >= 0 ? "↑" : "↓"} {Math.abs(delta)}%</span>}
      <span className="muted small-text">{note ?? t("owner.vs_prev")}</span>
    </div>
  );
}

/** Owner dashboard: business KPIs, revenue vs AI cost, funnel, payment approvals, universities, subjects, health, alerts, students. */
export default function Admin() {
  useLang();
  const [allowed, setAllowed] = useState(null);
  const [tick, setTick] = useState(0);   // bumped after the assistant changes something, so the lists below reload
  const [days, setDays] = useState(30);
  const [ov, setOv] = useState(null);
  const [name, setName] = useState("");

  useEffect(() => { api.amAdmin().then(setAllowed); api.profile().then((p) => setName(p?.full_name?.split(" ")[0] ?? "")).catch(() => {}); }, []);
  const loadOv = () => api.adminOverview(days).then(setOv).catch(() => setOv(false));
  useEffect(() => { if (allowed) loadOv(); }, [allowed, days]);

  if (allowed === null) return <main className="wide" id="main"><p className="muted">{t("loading")}</p></main>;
  if (!allowed) return <main className="wide" id="main"><p>{errorText("forbidden")}</p></main>;
  const hour = new Date().getHours();
  const net = ov ? ov.revenue - ov.ai_cost - ov.university_share : null;

  return (
    <main className="wide dash" id="main" tabIndex={-1}>
      <div className="dash-head">
        <div>
          <h1 className="h-underline">{t(hour < 12 ? "owner.morning" : "owner.evening", { name })} 👋</h1>
          {!GUEST && ov && ov.pending_payments > 0 && <p className="banner warn inline-banner">{t("owner.pending_banner", { n: ov.pending_payments })}</p>}
        </div>
        <div className="dash-tools">
          <nav className="anchor-nav" aria-label={t("owner.sections")}>
            {!GUEST && <a href="#payments" onClick={(e) => { e.preventDefault(); document.getElementById("payments")?.scrollIntoView({ behavior: "smooth" }); }}><Icon name="card" size={18} /> {t("owner.payments")}</a>}
            <a href="#students" onClick={(e) => { e.preventDefault(); document.getElementById("students")?.scrollIntoView({ behavior: "smooth" }); }}><Icon name="users" size={18} /> {t("owner.students")}</a>
            {!GUEST && <a href="#universities" onClick={(e) => { e.preventDefault(); document.getElementById("universities")?.scrollIntoView({ behavior: "smooth" }); }}><Icon name="bank" size={18} /> {t("owner.universities")}</a>}
          </nav>
          <label className="inline select-wrap"><span className="sr">{t("owner.range")}</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {RANGES.map((d) => <option key={d} value={d}>{t("owner.last_days", { n: d })}</option>)}
            </select>
          </label>
        </div>
      </div>

      {ov === null ? <p className="muted">{t("loading")}</p> : ov === false ? <p className="err">{errorText("upstream")}</p> : (
        <>
          <div className="kpi-grid">
            {!GUEST && <Kpi icon="wallet" label={t("owner.revenue")} value={egp(ov.revenue)} delta={trend(ov.revenue, ov.revenue_prev)} />}
            <Kpi icon="userPlus" label={t("owner.new_subs")} value={n(ov.new_subs)} delta={trend(ov.new_subs, ov.new_subs_prev)} />
            <Kpi icon="book" label={t("owner.trial_now")} value={n(ov.trial_now)} delta={trend(ov.trial_now, ov.trial_now_prev)} />
            <Kpi icon="funnel" label={t("owner.conversion")} value={ov.conversion == null ? "—" : `${ov.conversion}%`}
              delta={ov.conversion != null && ov.conversion_prev != null ? ov.conversion - ov.conversion_prev : null} />
            {!GUEST && <Kpi icon="chip" label={t("owner.ai_cost")} value={egp(ov.ai_cost)} delta={trend(ov.ai_cost, ov.ai_cost_prev)} note={t("owner.estimate")} />}
            {!GUEST && <Kpi icon="bars" label={t("owner.net")} value={egp(net)} note={t("owner.net_note")} />}
          </div>

          <div className="chart-row" style={GUEST ? { gridTemplateColumns: "1fr" } : undefined}>
            {!GUEST && <section className="card" aria-labelledby="rev-h">
              <h2 id="rev-h" className="card-title"><Icon name="trend" /> {t("owner.revenue_vs_ai")}</h2>
              <p className="muted small-text">{t("owner.last_days", { n: ov.days })} · {t("owner.egp_day")}</p>
              <LineChart labels={ov.series.map((x) => x.day)} label={t("owner.revenue_vs_ai")}
                series={[
                  { values: ov.series.map((x) => x.revenue), color: "#1F6F5C", label: t("owner.revenue_line"), area: true },
                  { values: ov.series.map((x) => x.ai_cost), color: "#F59E0B", label: t("owner.ai_line"), dashed: true },
                ]} />
            </section>}
            <section className="card" aria-labelledby="fun-h">
              <h2 id="fun-h" className="card-title"><Icon name="funnel" /> {t("owner.funnel")}</h2>
              <Funnel label={t("owner.funnel")} steps={[
                { label: t("owner.f_signed"), value: ov.funnel.signed }, { label: t("owner.f_started"), value: ov.funnel.started },
                { label: t("owner.f_trial"), value: ov.funnel.trial_done }, { label: t("owner.f_subscribed"), value: ov.funnel.subscribed }]} />
              <p className="info-strip small">{t("owner.f_note", { pct: ov.funnel.trial_done ? Math.round((100 * ov.funnel.subscribed) / ov.funnel.trial_done) : 0, a: ov.funnel.subscribed, b: ov.funnel.trial_done })}</p>
            </section>
          </div>
        </>
      )}

      {allowed && <Live />}

      {!GUEST && <Payments key={`p${tick}`} onReviewed={loadOv} />}

      {ov && (
        <>
          <div className="chart-row">
            <section className="card" id="universities" aria-labelledby="uni-h">
              <h2 id="uni-h" className="card-title"><Icon name="bank" /> {t("owner.universities")}</h2>
              {ov.universities.length === 0 ? <p className="muted">{t("owner.none")}</p> : (
                <div className="table-wrap" tabIndex={0} role="region" aria-label={`${t("admin.table")} 1`}><table className="data-table">
                  <thead><tr><th scope="col">{t("teach.university")}</th><th scope="col">{t("teach.faculty")}</th><th scope="col">{t("teach.members")}</th><th scope="col">{t("teach.paid")}</th>{!GUEST && <th scope="col">{t("owner.due")}</th>}<th scope="col">{t("owner.status")}</th></tr></thead>
                  <tbody>{ov.universities.map((u, i) => (
                    <tr key={i}><td dir="auto">{u.university}</td><td dir="auto">{u.faculty}</td><td>{n(u.students)}</td><td>{n(u.paid)}</td>{!GUEST && <td>{egp(u.due)}</td>}
                      <td><span className={`chip ${u.active ? "ok" : "warn"}`}>{u.active ? t("owner.active") : t("owner.paused")}</span></td></tr>))}
                  </tbody></table></div>
              )}
            </section>
            <section className="card" aria-labelledby="top-h">
              <h2 id="top-h" className="card-title"><Icon name="bars" /> {t("owner.top_subjects")}</h2>
              {ov.top_subjects.length === 0 ? <p className="muted">{t("owner.none")}</p> : (
                <div className="table-wrap" tabIndex={0} role="region" aria-label={`${t("admin.table")} 2`}><table className="data-table">
                  <thead><tr><th scope="col">#</th><th scope="col">{t("owner.subject")}</th><th scope="col">{t("teach.members")}</th><th scope="col">{t("owner.lessons_week")}</th><th scope="col">{t("teach.col_acc")}</th></tr></thead>
                  <tbody>{ov.top_subjects.map((s, i) => (
                    <tr key={i}><td>{i + 1}</td><td dir="auto">{s.name}</td><td>{n(s.students)}</td><td>{n(s.lessons)}</td>
                      <td>{s.accuracy == null ? "—" : <span className="chip ok">{s.accuracy}%</span>}</td></tr>))}
                  </tbody></table></div>
              )}
            </section>
          </div>

          <div className="chart-row">
            <section className="card" aria-labelledby="hl-h">
              <h2 id="hl-h" className="card-title"><Icon name="pulse" /> {t("owner.health")}</h2>
              <div className="kpi-grid mini">
                <Kpi icon="db" label={t("owner.ai_today")} value={n(ov.health.ai_today)} note={t("owner.ai_today_note")} />
                <Kpi icon="play" label={t("owner.lessons_today")} value={n(ov.health.lessons_today)} note={" "} />
              </div>
              <Meter label={t("owner.db")} value={ov.health.db_bytes} max={500 * MB} text={`${Math.round(ov.health.db_bytes / MB)} / 500 MB`} />
              <Meter label={t("owner.storage")} value={ov.health.receipts_bytes} max={1024 * MB} text={`${Math.round(ov.health.receipts_bytes / MB)} MB / 1 GB`} />
            </section>
            <section className="card" aria-labelledby="al-h">
              <h2 id="al-h" className="card-title"><Icon name="bell" /> {t("owner.alerts")}</h2>
              <ul className="alerts">
                {ov.alerts.ip_blocked_today > 0 && <li className="alert bad"><Icon name="alert" size={18} /> {t("owner.a_ip", { n: ov.alerts.ip_blocked_today })}</li>}
                {!GUEST && ov.alerts.old_pending > 0 && <li className="alert warn"><Icon name="clock" size={18} /> {t("owner.a_pending", { n: ov.alerts.old_pending })}</li>}
                {ov.alerts.weak_lectures.map((w, i) => <li key={i} className="alert warn" dir="auto"><Icon name="alert" size={18} /> {t("owner.a_weak", { title: w.title, course: w.course, acc: w.accuracy })}</li>)}
                {ov.alerts.ip_blocked_today === 0 && ov.alerts.old_pending === 0 && ov.alerts.weak_lectures.length === 0 && <li className="alert ok">✓ {t("owner.a_none")}</li>}
              </ul>
            </section>
          </div>
        </>
      )}

      <Evals />
      {/* Guests see no money: no payments, discounts, prices, share rewards, or the assistant that grants discounts. */}
      {!GUEST && <Assistant onChanged={() => { setTick((n) => n + 1); loadOv(); }} />}
      {!GUEST && <Discounts key={`d${tick}`} />}
      {!GUEST && <TermDates />}
      <ExamBank />
      {!GUEST && <ShareClaims key={`s${tick}`} />}
      <StudentTools />
    </main>
  );
}

/** Payment approvals (pending first; history tabs). */
function Payments({ onReviewed }) {
  const [tab, setTab] = useState("submitted");
  const [rows, setRows] = useState(null);
  const [msg, setMsg] = useState("");
  const load = () => { setRows(null); api.adminList(tab).then(setRows).catch((e) => { setRows([]); setMsg(errorText(e)); }); };
  useEffect(load, [tab]);

  async function review(r, approve) {
    let reason = "";
    if (!approve) {
      reason = prompt(t("admin.reject_prompt"), t("admin.reject_default")) || "";
      if (!reason.trim()) return;
    }
    setMsg("");
    try { await api.adminReview(r.id, approve, reason.trim()); setMsg(t(approve ? "admin.approved_msg" : "admin.rejected_msg", { ref: r.ref })); load(); onReviewed(); }
    catch (e) { setMsg(errorText(e)); load(); }
  }
  const locale = getLang() === "ar" ? "ar-EG" : "en-GB";

  return (
    <section className="card pending-card" id="payments" aria-labelledby="pay-h">
      <div className="card-top">
        <h2 id="pay-h" className="card-title"><Icon name="card" /> {t("owner.pending")}</h2>
        <div className="tabs-2 admin-tabs" role="tablist">
          {TABS.map((k) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(`admin.tab.${k}`)}</button>)}
        </div>
      </div>
      <p role="status" className="ok">{msg}</p>
      {rows === null ? <p className="muted">{t("loading")}</p> : rows.length === 0 ? <p className="muted">{t("admin.empty")}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={`${t("admin.table")} 3`}><table className="data-table pay-table">
          <thead><tr><th scope="col">{t("admin.student")}</th><th scope="col">{t("owner.subject")}</th><th scope="col">{t("admin.amount")}</th><th scope="col">{t("owner.method")}</th>
            <th scope="col">{t("admin.txn")}</th><th scope="col">{t("owner.receipt")}</th><th scope="col">{tab === "submitted" ? t("owner.action") : t("admin.sent")}</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td dir="auto"><strong>{r.student?.full_name || "—"}</strong><br /><span className="muted small-text">{r.student?.university}</span></td>
              <td dir="auto">{r.subject?.name}</td>
              <td>{egp(r.amount)}{r.plan && r.plan !== "term" && <><br /><span className="chip">{t(`plan.${r.plan}`)}</span></>}</td>
              <td>{t(`pay.${r.method}`)}<br /><span className="muted small-text" dir="ltr">{r.sender}</span></td>
              <td dir="ltr">{r.txn_ref}<br /><span className="muted small-text">{r.ref}</span></td>
              <td>{r.receipt_url ? <a href={r.receipt_url} target="_blank" rel="noopener noreferrer" className="receipt-thumb"><img src={r.receipt_url} alt={`${t("owner.receipt")} ${r.ref}`} /></a> : <span className="muted">—</span>}</td>
              <td>{tab === "submitted" ? (<>
                <FraudBadge kind="payment" id={r.id} fraud={r.fraud} />
                <div className="admin-actions">
                  <button className="primary small" onClick={() => review(r, true)}>{t("admin.approve")}</button>
                  <button className="ghost small danger-outline" onClick={() => review(r, false)}>{t("admin.reject")}</button>
                </div></>
              ) : <span className="small-text">{r.submitted_at ? new Date(r.submitted_at).toLocaleString(locale) : "—"}{r.reject_reason ? ` · ${r.reject_reason}` : ""}</span>}</td>
            </tr>))}
          </tbody></table></div>
      )}
    </section>
  );
}

/** Find a student by email: remove a device, sign out the active device, enable the professor dashboard. */
function StudentTools() {
  useLang();
  const [email, setEmail] = useState("");
  const [st, setSt] = useState(undefined);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function find(e) {
    e?.preventDefault();
    if (!email.includes("@")) return;
    setBusy(true); setMsg("");
    try { setSt(await api.adminStudent(email)); } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  async function act(fn) {
    setBusy(true); setMsg("");
    try { await fn(); setMsg(t("admin.done")); await find(); } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  const when = (d) => (d ? new Date(d).toLocaleString(getLang() === "ar" ? "ar-EG" : "en-GB") : "—");
  const open = (e) => { setEmail(e); setBusy(true); setMsg(""); api.adminStudent(e).then(setSt).catch((err) => setMsg(errorText(err))).finally(() => setBusy(false)); };

  return (
    <>
    <StudentsList onOpen={open} />
    <section className="card" id="students-tools" aria-labelledby="stu-h">
      <h2 id="stu-h" className="card-title"><Icon name="search" /> {t("admin.students")}</h2>
      <form className="row-form" onSubmit={find}>
        <label className="sr" htmlFor="stu-email">{t("admin.email_ph")}</label>
        <input id="stu-email" type="email" dir="ltr" placeholder={t("admin.email_ph")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="primary" disabled={busy}>{t("admin.search")}</button>
      </form>
      <p role="status" className="ok">{msg}</p>
      {st === null && <p className="muted">{t("admin.no_student")}</p>}
      {st && (
        <div className="student-box">
          <p><strong>{st.name || "—"}</strong> · <span dir="ltr">{st.email}</span>
            {" · "}<span className="chip">{st.provider === "google" ? "Google" : t("admin.via_email")}</span></p>
          {st.profile_done
            ? <p className="muted" dir="auto">🎓 {st.university} · {st.faculty} · {t("home.year", { year: st.study_year })}</p>
            : <p className="err">{t("admin.no_profile")}</p>}
          {st.blocked && <p className="err">{t("admin.blocked", { r: st.blocked })}</p>}
          <h3>{t("admin.devices")}</h3>
          <ul className="device-list">
            {st.devices.map((d) => (
              <li key={d.id}>
                <span className="muted small-text" dir="ltr">{(d.agent || "").slice(0, 70)}</span>
                <span className="muted small-text">{t("admin.last_seen")}: {when(d.last)}</span>
                <button className="ghost small" disabled={busy} onClick={() => act(() => api.adminRemoveDevice(d.id))}>{t("admin.remove_device")}</button>
              </li>
            ))}
          </ul>
          <div className="admin-actions">
            <button className="ghost small" disabled={busy || !st.session_at} onClick={() => act(() => api.adminResetSession(st.id))}>{t("admin.reset_session")}</button>
            <button className="ghost small" disabled={busy} onClick={() => act(() => api.adminSetTeacher(st.id, !st.teacher))}>{st.teacher ? t("admin.teacher_off") : t("admin.teacher_on")}</button>
          </div>
        </div>
      )}
    </section>
    </>
  );
}

/** Every registered student, newest first, with search. "Details" opens the student in the tools below. */
function StudentsList({ onOpen }) {
  useLang();
  const [q, setQ] = useState("");
  const [data, setData] = useState({ total: 0, rows: [] });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const locale = getLang() === "ar" ? "ar-EG" : "en-GB";

  async function load(e, more = false) {
    e?.preventDefault();
    setBusy(true); setMsg("");
    try {
      const r = await api.adminStudents(q, more ? data.rows.length : 0);
      setData(more ? { total: r.total, rows: [...data.rows, ...r.rows] } : r);
    } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);

  return (
    <section className="card" id="students" aria-labelledby="stl-h">
      <h2 id="stl-h" className="card-title"><Icon name="users" /> {t("stl.title")} <span className="chip">{t("stl.total", { n: data.total })}</span></h2>
      <form className="row-form" onSubmit={load}>
        <label className="sr" htmlFor="stl-q">{t("stl.ph")}</label>
        <input id="stl-q" type="search" placeholder={t("stl.ph")} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="primary" disabled={busy}>{t("admin.search")}</button>
      </form>
      <p role="status" className="err">{msg}</p>
      {data.rows.length === 0 ? <p className="muted">{busy ? "…" : t("stl.none")}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("stl.title")}>
          <table className="data-table">
            <thead><tr><th>{t("stl.name")}</th><th>{t("stl.email")}</th><th>{t("stl.uni")}</th><th>{t("stl.year")}</th><th>{t("stl.subjects")}</th><th>{t("stl.docs")}</th><th>{t("stl.parts")}</th><th>{t("stl.questions")}</th><th>{t("stl.paid")}</th><th>{t("stl.last")}</th><th>{t("stl.joined")}</th><th><span className="sr">{t("stl.details")}</span></th></tr></thead>
            <tbody>{data.rows.map((r) => (
              <tr key={r.id}>
                <td dir="auto">{r.name || "—"}</td>
                <td dir="ltr">{r.email}{r.provider === "google" ? " · G" : ""}</td>
                <td dir="auto">{r.university ? `${r.university}${r.faculty ? ` · ${r.faculty}` : ""}` : <span className="muted">{t("admin.no_profile")}</span>}</td>
                <td>{r.study_year ?? "—"}</td>
                <td>{r.subjects ?? "—"}</td>
                <td>{r.docs ?? "—"}</td>
                <td>{r.parts ?? "—"}</td>
                <td>{r.questions ?? "—"}</td>
                <td>{r.paid}</td>
                <td className="small-text">{r.last_seen ? new Date(r.last_seen).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
                <td className="small-text">{new Date(r.created_at).toLocaleDateString(locale)}</td>
                <td><button className="ghost small" onClick={() => { onOpen(r.email); document.getElementById("students-tools")?.scrollIntoView({ behavior: "smooth" }); }}>{t("stl.details")}</button></td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
      {data.rows.length < data.total && <button className="ghost" disabled={busy} onClick={() => load(null, true)}>{t("stl.more")}</button>}
    </section>
  );
}

/** Live: students on the platform right now (refreshes every 30 seconds), who opened it today, and site visitors. */
function Live() {
  useLang();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let off = false;
    const load = () => { if (!document.hidden) api.adminLive().then((x) => !off && (setD(x), setErr(""))).catch((e) => !off && setErr(errorText(e))); };
    load();
    const timer = setInterval(load, 30_000);
    return () => { off = true; clearInterval(timer); };
  }, []);
  const num = (x) => Number(x ?? 0).toLocaleString("en-GB");
  const max = d ? Math.max(1, ...d.series.map((r) => r.visitors)) : 1;

  return (
    <section className="card" id="live" aria-labelledby="live-h">
      <h2 id="live-h" className="card-title"><Icon name="pulse" /> {t("live.title")}</h2>
      {err && <p className="err" role="status">{err}</p>}
      {!d ? (!err && <p className="muted">{t("loading")}</p>) : (
        <>
          <div className="kpi-grid">
            <div className="kpi"><div className="kpi-head"><span>{t("live.now")}</span><span className="live-dot" aria-hidden="true" /></div><div className="kpi-value" aria-live="polite">{num(d.online_now)}</div><span className="muted small-text">{t("live.now_note")}</span></div>
            <div className="kpi"><div className="kpi-head"><span>{t("live.today")}</span><Icon name="users" /></div><div className="kpi-value">{num(d.active_today)}</div><span className="muted small-text">{t("live.week", { n: num(d.active_7d) })}</span></div>
            <div className="kpi"><div className="kpi-head"><span>{t("live.visitors_today")}</span><Icon name="trend" /></div><div className="kpi-value">{num(d.visitors_today)}</div><span className="muted small-text">{t("live.visitors_note")}</span></div>
            <div className="kpi"><div className="kpi-head"><span>{t("live.visitors_range")}</span><Icon name="bars" /></div><div className="kpi-value">{num(d.visitors_7d)}</div><span className="muted small-text">{t("live.visitors_30", { n: num(d.visitors_30d) })}</span></div>
          </div>
          <h3>{t("live.chart")}</h3>
          <ul className="mini-bars" aria-label={t("live.chart")}>
            {d.series.map((r) => (
              <li key={r.day} title={`${r.day}: ${r.visitors} / ${r.active}`}>
                <span className="bar" style={{ height: `${Math.round((r.visitors / max) * 100)}%` }} />
                <span className="sr">{t("live.bar", { day: r.day, v: r.visitors, a: r.active })}</span>
              </li>))}
          </ul>
          <h3>{t("live.who")}</h3>
          {d.online.length === 0 ? <p className="muted">{t("live.nobody")}</p> : (
            <ul className="online-list">{d.online.map((o, i) => (
              <li key={i}><span className="live-dot" aria-hidden="true" /> <strong dir="auto">{o.name || "—"}</strong> <span className="muted small-text" dir="ltr">{o.email}</span>{o.university && <span className="muted small-text" dir="auto"> · {o.university}</span>}</li>))}
            </ul>)}
        </>
      )}
    </section>
  );
}
