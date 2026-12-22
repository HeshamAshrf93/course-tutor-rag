import { t } from "./i18n.js";
import { waNumber } from "./phone.js";

const SITE = "https://mo3ed.abp-ai.org";
export const NO_CONTACT = "ممنوع التواصل";   // tag: never appears in a send list
const DAY = 864e5;

/** Who to talk to, and about what. "Trial over" is split: someone who never tried the platform
 *  needs a question, not a price. */
export const SEGMENTS = ["new", "over_untried", "trial", "trial_ending", "over_used", "paid", "expired"];
export const segmentOf = (r) => (r.stage === "trial_over" ? (r.docs === 0 && r.parts === 0 ? "over_untried" : "over_used") : r.stage);

export const defaultTemplate = (seg) => t(`crm.msg.${seg === "over_used" ? "trial_over" : seg}`, { name: "{name}", site: SITE });
/** Fills {name}; when the name is missing the sentence still reads naturally. */
export const fill = (template, r) => {
  const name = (r.name || "").trim().split(/\s+/)[0] || "";
  return template.replaceAll("{name}", name).replace(/ {2,}/g, " ").replace(/ ([،,])/g, "$1").trim();
};
export const messageFor = (r) => fill(defaultTemplate(segmentOf(r)), r);

/** "ready" | "recent" (contacted in the last 3 days) | "no_phone" | "blocked" */
export function sendState(r) {
  if ((r.tags || []).includes(NO_CONTACT)) return "blocked";
  if (!waNumber(r.phone)) return "no_phone";
  if (r.contacted_at && Date.now() - new Date(r.contacted_at).getTime() < 3 * DAY) return "recent";
  return "ready";
}
