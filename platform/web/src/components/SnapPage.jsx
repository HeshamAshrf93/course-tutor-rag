import { t, useLang } from "../lib/i18n.js";
import Snap from "./Snap.jsx";

export default function SnapPage({ onBack }) {
  useLang();
  return (
    <main className="narrow" id="main" tabIndex={-1}>
      <button className="ghost" onClick={onBack}>‹ {t("lesson.back")}</button>
      <Snap subjectId={null} />
    </main>
  );
}
