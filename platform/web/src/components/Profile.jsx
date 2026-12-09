import { t, useLang } from "../lib/i18n.js";
import ProfileForm from "./ProfileForm.jsx";

export default function Profile({ profile, onSaved, onBack }) {
  useLang();
  return (
    <main className="narrow" id="main" tabIndex={-1}>
      <button className="ghost" onClick={onBack}>‹ {t("lesson.back")}</button>
      <ProfileForm initial={profile} title={t("prof.title")} submitLabel={t("prof.save")} onSaved={onSaved} />
    </main>
  );
}
