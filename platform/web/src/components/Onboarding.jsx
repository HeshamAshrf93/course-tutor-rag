import { t, useLang } from "../lib/i18n.js";
import ProfileForm from "./ProfileForm.jsx";

export default function Onboarding({ onDone, suggested }) {
  useLang();
  return (
    <main className="narrow" id="main" tabIndex={-1}>
      <ProfileForm initial={suggested} title={t("onb.title")} lead={t("onb.lead")} submitLabel={t("onb.go")} note={t("onb.note")} onSaved={onDone} />
    </main>
  );
}
