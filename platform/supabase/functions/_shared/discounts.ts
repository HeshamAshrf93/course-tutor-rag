// Which of a student's discounts a payment uses, and what is left to pay. Pure: no database, so it can be tested on its own.
//   personal / share  an amount in EGP, used once
//   percent           a standing percent, never used up
//   percent_once      a percent (100 = free) used up by one subject
// `plans` limits a discount to some packages (null = any). Rows with the same `batch` were given together
// ("3 subjects"), so one payment takes at most one of them.
import type { PlanId } from "./plans.ts";

export type Discount = { id: string; kind: string; amount: number; plans?: string[] | null; batch?: string | null };

/** What the admin can choose as "package": each opens these plans. Upgrading a review is part of the term package. */
export const CATEGORIES: Record<string, PlanId[]> = { term: ["term", "upgrade"], summer: ["summer"], review: ["review"], bundle3: ["bundle3"] };
/** "A subject" never means the 3-subject bundle: one free subject must not open three. */
export const SINGLE_SUBJECT: PlanId[] = ["term", "summer", "review", "upgrade"];
export const MAX_SUBJECTS = 10;

export function pickDiscounts(price: number, plan: string, reserved: Discount[], available: Discount[]): { use: string[]; amount: number } {
  const batches = new Set<string>();
  // Already reserved rows come first, so computing the same request again gives the same answer.
  const mine = [...reserved, ...available].filter((d) => {
    if (d.plans && !d.plans.includes(plan)) return false;
    if (!d.batch) return true;
    if (batches.has(d.batch)) return false;
    batches.add(d.batch);
    return true;
  });
  const standing = Math.max(0, ...mine.filter((d) => d.kind === "percent").map((d) => d.amount));
  const once = mine.filter((d) => d.kind === "percent_once").sort((a, b) => b.amount - a.amount)[0];
  if (standing >= 100 || price <= 0) return { use: [], amount: 0 };
  if (once && once.amount >= 100) return { use: [once.id], amount: 0 };   // free: keep the other discounts for later

  const use: string[] = [];
  let fixed = 0;
  for (const d of mine) {
    if (d.kind === "percent" || d.kind === "percent_once") continue;
    if (fixed >= price) break;
    use.push(d.id); fixed += d.amount;
  }
  const left = Math.max(0, price - fixed);
  let pct = standing;
  if (left > 0 && once && once.amount > standing) { pct = once.amount; use.push(once.id); }
  return { use, amount: Math.max(0, left - Math.round((left * pct) / 100)) };
}

/** Checks an admin's request and returns the rows to store, or null when it makes no sense. */
export function discountRows(b: any, prices: Record<string, { price: number }>): { kind: string; amount: number; plans: PlanId[] | null; batch: string | null }[] | null {
  const category = b?.category ? String(b.category) : "";
  if (category && !Object.hasOwn(CATEGORIES, category)) return null;
  const percent = b?.free === true ? 100 : Math.round(Number(b?.percent));
  const isPercent = percent >= 1 && percent <= 100;
  const all = b?.subjects === "all" || (b?.subjects == null && isPercent && b?.free !== true);
  const count = all || b?.subjects == null ? 1 : Number(b.subjects);
  if (!Number.isInteger(count) || count < 1 || count > MAX_SUBJECTS) return null;
  const plans = category ? CATEGORIES[category] : null;
  if (isPercent && all) return [{ kind: "percent", amount: percent, plans, batch: null }];
  if (all) return null;   // a fixed amount needs a number of subjects
  const amount = isPercent ? percent : Math.round(Number(b?.amount));
  if (!isPercent && !(amount >= 1 && amount <= prices[category || "term"].price)) return null;
  const batch = count > 1 ? crypto.randomUUID() : null;
  return Array.from({ length: count }, () => ({ kind: isPercent ? "percent_once" : "personal", amount, plans: plans ?? (isPercent || count > 1 ? SINGLE_SUBJECT : null), batch }));
}
