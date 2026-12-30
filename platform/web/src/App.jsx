import { lazy, Suspense, useEffect, useState } from "react";
import { api, DEMO, GUEST } from "./lib/api.js";
import { endGuest } from "./lib/guest.js";
import { getLang, t, useLang } from "./lib/i18n.js";
import Auth from "./components/Auth.jsx";
import { LangSwitch, Logo } from "./components/Brand.jsx";
import Onboarding from "./components/Onboarding.jsx";
import Library from "./components/Library.jsx";
import Subject from "./components/Subject.jsx";
import Lesson from "./components/Lesson.jsx";
import Legal from "./components/Legal.jsx";
import Memory from "./components/Memory.jsx";
import Review from "./components/Review.jsx";
import Plan from "./components/Plan.jsx";
import Profile from "./components/Profile.jsx";
import SnapPage from "./components/SnapPage.jsx";
import UploadStatus from "./components/UploadStatus.jsx";
import { PROFESSORS } from "./lib/features.js";
import Unsubscribe from "./components/Unsubscribe.jsx";
import Landing from "./components/Landing.jsx";
import AccountMenu from "./components/AccountMenu.jsx";
import { DASHBOARD, STUDENT_SITE } from "./lib/host.js";

// Staff screens load on demand, so students don't download them.
const Admin = lazy(() => import("./components/Admin.jsx"));
const Teach = lazy(() => import("./components/Teach.jsx"));

const parseHash = () => {
  const h = location.hash;
  let m;
  if ((m = h.match(/^#\/doc\/([0-9a-f-]{36})(?:\/(\d{1,3}))?$/))) return { page: "doc", id: m[1], section: Number(m[2] || 0) };
  if ((m = h.match(/^#\/plan\/([0-9a-f-]{36})$/))) return { page: "plan", id: m[1] };
  if ((m = h.match(/^#\/subject\/([0-9a-f-]{36})(\/pay)?$/))) return { page: "subject", id: m[1], pay: !!m[2] };
  if (h === "#/admin") return { page: "admin" };
  if (h === "#/review") return { page: "review" };
  if (h === "#/memory") return { page: "memory" };
  if (h === "#/profile") return { page: "profile" };
  if (h === "#/snap") return { page: "snap" };
  if (h === "#/teach") return { page: "teach" };
  if ((m = h.match(/^#\/teach\/([0-9a-f-]{36})$/))) return { page: "teach", id: m[1] };
  if ((m = h.match(/^#\/unsubscribe\/([0-9a-f]{48})$/))) return { page: "unsubscribe", id: m[1] };
  if (h === "#/login" || h === "#/signup") return { page: h.slice(2) };
  if (h === "#/privacy" || h === "#/terms") return { page: h.slice(2) };
  return { page: "home" };
};
// Back from the online payment page: open the subject's payment card, which asks the server whether the money arrived.
{
  const back = new URLSearchParams(location.search).get("pay_back")?.match(/^[0-9a-f-]{36}/)?.[0];
  if (back) history.replaceState(null, "", `${location.pathname}#/subject/${back}/pay`);
}
// The dashboard site only shows the admin panel (and the legal pages).
const currentRoute = () => {
  const r = parseHash();
  return DASHBOARD && r.page !== "privacy" && r.page !== "terms" ? { page: "admin" } : r;
};
const go = (hash) => { location.hash = hash; };

export default function App() {
  useLang();
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(undefined);
  const [route, setRoute] = useState(currentRoute());
  const [admin, setAdmin] = useState(false);
  const [teacher, setTeacher] = useState(false);
  const [notice, setNotice] = useState(null);       // device rule that signed this device out
  const [recovery, setRecovery] = useState(false);  // came from a "reset password" email

  useEffect(() => {
    (async () => {
      // Coming back from Google/Facebook: this device takes over the account (same rules as a password login).
      const status = await api.finishOAuth();
      if (status && status !== "ok") setNotice(status);
      setUser(await api.session());
    })();
    const off = api.onAuth((u, event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      setUser(u);
    });
    if (!DASHBOARD) api.logVisit();
    const onHash = () => { setRoute(currentRoute()); window.scrollTo(0, 0); };
    addEventListener("hashchange", onHash);
    return () => { off(); removeEventListener("hashchange", onHash); };
  }, []);

  // Device rules first (one device at a time, max 2 devices, one account per device), then load the profile.
  useEffect(() => {
    if (!user || recovery) { setProfile(undefined); setAdmin(false); return; }
    let stop = false;
    const kick = async (status) => {
      stop = true;
      await api.signOut();
      setNotice(status); setUser(null); go("");
    };
    (async () => {
      const status = await api.deviceStatus();
      if (stop) return;
      if (status !== "ok") return kick(status);
      setNotice(null);
      api.profile().then((p) => !stop && setProfile(p ?? null));
      api.amAdmin().then((a) => !stop && setAdmin(a));
      api.isTeacher().then((x) => !stop && setTeacher(x)).catch(() => {});
    })();
    if (!DASHBOARD) api.touchPresence();
    const check = async () => {
      if (stop || document.hidden) return;
      if (!DASHBOARD) api.touchPresence();
      const status = await api.deviceStatus();
      if (status !== "ok" && !stop) kick(status);
    };
    const timer = setInterval(check, 60_000);
    addEventListener("focus", check);
    return () => { stop = true; clearInterval(timer); removeEventListener("focus", check); };
  }, [user?.id, recovery]);

  const refreshUser = () => api.session().then(setUser);
  const backFromDoc = (docId, pay = false) => api.document(docId).then((d) => go(d ? `#/subject/${d.subject_id}${pay ? "/pay" : ""}` : ""));
  const skip = <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>{t("nav.skip")}</a>;

  if (route.page === "privacy" || route.page === "terms") return <>{skip}<Legal page={route.page} onBack={() => go("")} /></>;
  if (route.page === "unsubscribe") return <>{skip}<Unsubscribe token={route.id} onHome={() => go("")} /></>;
  if (user === undefined) return null;
  // Visitors get the public home page; a sign-in problem, a password reset or a deep link goes to the form.
  if (!user && !recovery && !notice && !DASHBOARD && route.page === "home") return <>{skip}<Landing /></>;
  if (!user || recovery) {
    return (
      <>
        {skip}
        <AuthGate notice={notice} recovery={recovery} onRecovered={() => { setRecovery(false); go(""); }} onDone={refreshUser} startView={route.page === "signup" ? "signup" : "signin"} key={route.page} />
      </>
    );
  }

  const signOut = async () => { await api.signOut(); setUser(null); go(""); };
  let page = null;
  if (DASHBOARD) page = <Admin />;   // the admin panel needs no student profile; it checks admin rights itself
  else if (profile === undefined) page = null;
  else if (!profile) page = <Onboarding onDone={setProfile} suggested={{ full_name: user?.user_metadata?.full_name || user?.user_metadata?.name || "" }} />;
  // Students who signed up before the WhatsApp number was required add it once.
  else if (!profile.phone && route.page !== "privacy" && route.page !== "terms") page = <Onboarding phoneOnly onDone={setProfile} suggested={profile} />;
  else if (route.page === "snap") page = <SnapPage onBack={() => go("")} />;
  else if (route.page === "profile") page = <Profile profile={profile} onSaved={setProfile} onBack={() => go("")} />;
  else if (route.page === "admin") page = <Admin />;
  else if (route.page === "review") page = <Review onBack={() => go("")} />;
  else if (route.page === "memory") page = <Memory onBack={() => (history.length > 1 ? history.back() : go(""))} onOpenPart={(id, idx) => go(`#/doc/${id}${idx ? `/${idx}` : ""}`)} />;
  else if (route.page === "teach" && (PROFESSORS || admin)) page = <Teach isAdmin={admin} courseId={route.id} onOpen={(id) => go(`#/teach/${id}`)} />;
  else if (route.page === "doc") page = <Lesson key={route.id + ":" + route.section} documentId={route.id} startSection={route.section} onBack={() => backFromDoc(route.id)} onUnlock={() => backFromDoc(route.id, true)} />;
  else if (route.page === "plan") page = <Plan key={route.id} assessmentId={route.id} onOpenLesson={(id, idx) => go(`#/doc/${id}/${idx}`)} onBack={() => history.back()} />;
  else if (route.page === "subject") page = <Subject key={route.id + (route.pay ? ":pay" : "")} subjectId={route.id} focusPay={route.pay} onOpenDoc={(id, idx) => go(`#/doc/${id}${idx ? `/${idx}` : ""}`)} onBack={() => go("")} onPlan={(id) => go(`#/plan/${id}`)} />;
  else page = <Library profile={profile} onOpenSubject={(id) => go(`#/subject/${id}`)} onReview={() => go("#/review")} onPlan={(id) => go(`#/plan/${id}`)} onOpenDoc={(id, idx) => go(`#/doc/${id}${idx ? `/${idx}` : ""}`)} onSnap={() => go("#/snap")} />;

  return (
    <>
      {skip}
      <header className={DASHBOARD ? "top top-dash" : "top"}>
        {!DASHBOARD && !["home", "login", "signup"].includes(route.page) && <button className="ghost small back-btn" onClick={() => (history.length > 1 ? history.back() : go(""))} aria-label={t("nav.back")}><span aria-hidden="true">{getLang() === "ar" ? "→" : "←"}</span> <span className="back-label">{t("nav.back")}</span></button>}
        <a href="#" className="logo-link" aria-label="Mo3ed"><Logo small /></a>
        {DASHBOARD && <span className="badge">{t("nav.admin")}</span>}
        {DEMO && <span className="badge">{t(GUEST ? "guest.badge" : "nav.demo")}</span>}
        <span className="spacer" />
        {(DASHBOARD || !profile) && <LangSwitch />}
        {DASHBOARD && <a href={STUDENT_SITE} className="ghost small btn-link" target="_blank" rel="noopener">{t("nav.open_site")}</a>}
        {!DASHBOARD && profile
          ? <AccountMenu profile={profile} signOutLabel={t(GUEST ? "guest.exit" : "nav.signout")} onSignOut={signOut}
              links={[["#/profile", t("prof.title")], ["#/memory", t("mem.title")], teacher && (PROFESSORS || admin) && ["#/teach", t("nav.teach")], admin && ["#/admin", t("nav.admin")]].filter(Boolean)} />
          : <button className="ghost small" onClick={signOut}>{t(GUEST ? "guest.exit" : "nav.signout")}</button>}
      </header>
      {GUEST && <p className="banner ok guest-banner" role="note">👀 {t(DASHBOARD ? "guest.banner_dash" : "guest.banner")} <button className="link" onClick={endGuest}>{t("guest.signup")}</button></p>}
      {!DASHBOARD && profile && <UploadStatus onOpenDoc={(id) => go(`#/doc/${id}`)} />}
      <Suspense fallback={<main className="wide" id="main"><p className="muted">{t("loading")}</p></main>}>{page}</Suspense>
    </>
  );
}

// In demo mode there is no auth event, so poll the in-memory session after submit.
function AuthGate({ onDone, ...props }) {
  useEffect(() => {
    if (!DEMO) return;
    const timer = setInterval(onDone, 300);
    return () => clearInterval(timer);
  }, []);
  return <Auth {...props} />;
}
