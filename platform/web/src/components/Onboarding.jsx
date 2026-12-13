import { t, useLang } from "../lib/i18n.js";
import ProfileForm from "./ProfileForm.jsx";

export default function Onboarding({ onDone, suggested, phoneOnly }) {
  useLang();
  return (
    <main className="narrow" id="main" tabIndex={-1}>
      <ProfileForm initial={suggested} title={t(phoneOnly ? "onb.phone_title" : "onb.title")} lead={t(phoneOnly ? "onb.phone_lead" : "onb.lead")} submitLabel={t(phoneOnly ? "prof.save" : "onb.go")} note={phoneOnly ? null : t("onb.note")} onSaved={onDone} />
    </main>
  );
}
