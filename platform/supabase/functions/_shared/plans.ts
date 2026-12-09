// How long a paid subject stays open.
//   term   → until the end of the current term (fixed month-day dates, Cairo), same for every student
//   summer → a fixed number of days from approval
// Prices are set here (env can override); term end dates come from app_settings so the admin can change them.

export type PlanId = "term" | "summer";
export type TermSettings = { ends: string[]; grace_days: number };

export const PLANS: Record<PlanId, { price: number; days?: number }> = {
  term: { price: Number(Deno.env.get("SUBJECT_PRICE_EGP") ?? "600") },
  summer: { price: Number(Deno.env.get("SUMMER_PRICE_EGP") ?? "350"), days: Number(Deno.env.get("SUMMER_DAYS") ?? "35") },
};
export const DEFAULT_TERMS: TermSettings = { ends: ["02-29", "09-30"], grace_days: 21 };
export const isPlan = (p: unknown): p is PlanId => p === "term" || p === "summer";
const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function cleanTerms(v: any): TermSettings {
  const ends = Array.isArray(v?.ends) ? v.ends.filter((x: unknown) => typeof x === "string" && MD.test(x)).slice(0, 4) : [];
  const grace = Number(v?.grace_days);
  return { ends: ends.length ? ends : DEFAULT_TERMS.ends, grace_days: Number.isFinite(grace) ? Math.min(60, Math.max(0, Math.round(grace))) : DEFAULT_TERMS.grace_days };
}

/** End of a Cairo calendar day (23:59:59 local) as an instant. Cairo is UTC+2 or +3; using +2 keeps it ≥ local midnight. */
function endOfCairoDay(year: number, md: string): Date {
  const [m, d] = md.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();          // clamp e.g. 02-30 → 02-28/29
  return new Date(Date.UTC(year, m - 1, Math.min(d, last), 21, 59, 59));
}

/** The first term end that is at least `grace_days` away. */
export function termEnd(now: Date, s: TermSettings = DEFAULT_TERMS): Date {
  const min = now.getTime() + s.grace_days * 86400e3;
  const y = now.getUTCFullYear();
  const options = [y, y + 1, y + 2].flatMap((yr) => s.ends.map((md) => endOfCairoDay(yr, md))).sort((a, b) => a.getTime() - b.getTime());
  return options.find((d) => d.getTime() >= min) ?? options[options.length - 1];
}

/** paid_until after approving a request. Never shortens access the student already has. */
export function accessUntil(plan: PlanId, now: Date, current: Date | null, s: TermSettings = DEFAULT_TERMS): Date {
  const stillOpen = current && current > now ? current : null;
  const until = plan === "summer"
    ? new Date((stillOpen ?? now).getTime() + (PLANS.summer.days ?? 35) * 86400e3)
    : termEnd(now, s);
  return stillOpen && stillOpen > until ? stillOpen : until;
}
