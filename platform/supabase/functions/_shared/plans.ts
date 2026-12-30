// How long a paid subject stays open.
//   term, review → every subject the student has, until the end of the current term (fixed month-day dates, Cairo)
//   summer → one subject, a fixed number of days from approval
// Prices are set here (env can override); term end dates come from app_settings so the admin can change them.

export type PlanId = "term" | "summer" | "review" | "upgrade" | "bundle3";
export type TermSettings = { ends: string[]; grace_days: number };

export const PLANS: Record<PlanId, { price: number; days?: number; credits?: number }> = {
  term: { price: Number(Deno.env.get("TERM_PRICE_EGP") ?? "600") },
  summer: { price: Number(Deno.env.get("SUMMER_PRICE_EGP") ?? "350"), days: Number(Deno.env.get("SUMMER_DAYS") ?? "35") },
  review: { price: Number(Deno.env.get("REVIEW_ALL_PRICE_EGP") ?? "150") },
  bundle3: { price: Number(Deno.env.get("BUNDLE3_PRICE_EGP") ?? "1500"), credits: 3 },   // no longer sold; kept so old requests and credits still work
  upgrade: { price: 0 },   // review → term: priced as the difference at request time
};
PLANS.upgrade.price = Math.max(0, PLANS.term.price - PLANS.review.price);
/** Plans that open all of the student's subjects, not only the one he paid from. */
export const ALL_SUBJECTS: PlanId[] = ["term", "review", "upgrade"];
/** What the subject includes once a plan is approved. */
export const ACCESS_OF: Record<PlanId, "term" | "summer" | "review"> = { term: "term", summer: "summer", review: "review", upgrade: "term", bundle3: "term" };
export const DEFAULT_REVIEW: { opens: string[] } = { opens: ["12-13", "05-15"] };
export const DEFAULT_TERMS: TermSettings = { ends: ["02-29", "07-15"], grace_days: 30 };
export const isPlan = (p: unknown): p is PlanId => typeof p === "string" && p in PLANS;
const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function cleanTerms(v: any): TermSettings {
  const ends = Array.isArray(v?.ends) ? v.ends.filter((x: unknown) => typeof x === "string" && MD.test(x)).slice(0, 4) : [];
  const grace = Number(v?.grace_days);
  return { ends: ends.length ? ends : DEFAULT_TERMS.ends, grace_days: Number.isFinite(grace) ? Math.min(60, Math.max(0, Math.round(grace))) : DEFAULT_TERMS.grace_days };
}

/** End of a Cairo calendar day (23:59:59 local) as an instant, in winter (UTC+2) and summer time (UTC+3). */
function endOfCairoDay(year: number, md: string): Date {
  const [m, d] = md.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();          // clamp e.g. 02-30 → 02-28/29
  const winter = new Date(Date.UTC(year, m - 1, Math.min(d, last), 21, 59, 59));
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Cairo" }).format(winter));
  return hour === 23 ? winter : new Date(winter.getTime() - 3600e3);
}

/** The first term end that is at least `grace_days` away. */
export function termEnd(now: Date, s: TermSettings = DEFAULT_TERMS): Date {
  const min = now.getTime() + s.grace_days * 86400e3;
  const y = now.getUTCFullYear();
  const options = [y, y + 1, y + 2].flatMap((yr) => s.ends.map((md) => endOfCairoDay(yr, md))).sort((a, b) => a.getTime() - b.getTime());
  return options.find((d) => d.getTime() >= min) ?? options[options.length - 1];
}

export function cleanReview(v: any): { opens: string[] } {
  const opens = Array.isArray(v?.opens) ? v.opens.filter((x: unknown) => typeof x === "string" && MD.test(x)).slice(0, 4) : [];
  return { opens: opens.length ? opens : DEFAULT_REVIEW.opens };
}

/** The review package can be bought from an "opens" date until the end of that term. Returns the window we're in, or
 *  the next one. */
export function reviewWindow(now: Date, terms: TermSettings = DEFAULT_TERMS, review = DEFAULT_REVIEW): { open: boolean; opens: Date; closes: Date } {
  const y = now.getUTCFullYear();
  const starts = [y - 1, y, y + 1].flatMap((yr) => review.opens.map((md) => { const [m, d] = md.split("-").map(Number); return new Date(Date.UTC(yr, m - 1, d, -2)); }))
    .sort((a, b) => a.getTime() - b.getTime());
  for (const st of starts) {
    const closes = termEnd(st, { ...terms, grace_days: 0 });
    if (now >= st && now <= closes) return { open: true, opens: st, closes };
  }
  const next = starts.find((st) => st > now) ?? starts[starts.length - 1];
  return { open: false, opens: next, closes: termEnd(next, { ...terms, grace_days: 0 }) };
}

/** paid_until after approving a request. Never shortens access the student already has. */
export function accessUntil(plan: PlanId, now: Date, current: Date | null, s: TermSettings = DEFAULT_TERMS): Date {
  const stillOpen = current && current > now ? current : null;
  const until = plan === "summer"
    ? new Date((stillOpen ?? now).getTime() + (PLANS.summer.days ?? 35) * 86400e3)
    : plan === "review" ? termEnd(now, { ...s, grace_days: 0 })   // the review closes with the term it belongs to
    : termEnd(now, s);
  return stillOpen && stillOpen > until ? stillOpen : until;
}
