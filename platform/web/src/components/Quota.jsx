import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { formatDate, t, useLang } from "../lib/i18n.js";

const KINDS = ["lesson", "question", "extra", "vision"];

/** Tells the student early (from 80%) which limit is running out, instead of surprising him in the middle of a lesson. */
export default function Quota() {
  useLang();
  const [q, setQ] = useState(null);
  useEffect(() => { let on = true; api.quota().then((x) => on && setQ(x)).catch(() => {}); return () => { on = false; }; }, []);
  if (!q?.max) return null;
  const low = KINDS.filter((k) => q.max[k] > 0 && q.used[k] >= q.max[k] * 0.8);
  if (!low.length) return null;
  const left = low.map((k) => t(`quota.${k}`, { n: Math.max(0, q.max[k] - q.used[k]) })).join(t("quota.sep"));
  return <p className="banner warn" role="status">◔ {q.paid ? t("quota.month", { left, date: formatDate(q.renews) }) : t("quota.trial", { left })}</p>;
}
