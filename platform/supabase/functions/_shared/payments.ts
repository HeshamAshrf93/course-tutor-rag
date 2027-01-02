import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

import { ACCESS_OF, accessUntil, ALL_SUBJECTS, cleanTerms, isPlan, type PlanId, PLANS, type TermSettings } from "./plans.ts";

const PLAN_AR: Record<string, string> = { term: "الترم كله، كل المواد", summer: "كورس صيفي (5 أسابيع)", review: "المراجعة النهائية، كل المواد", upgrade: "ترقية من المراجعة للترم", bundle3: "باقة 3 مواد" };

/** Term end dates set by the admin (falls back to the defaults). */
export async function termSettings(svc: SupabaseClient): Promise<TermSettings> {
  const { data } = await svc.from("app_settings").select("value").eq("key", "term_ends").maybeSingle();
  return cleanTerms(data?.value);
}
export const METHOD_AR: Record<string, string> = { vodafone_cash: "فودافون كاش", instapay: "إنستا باي", easykash: "إيزي كاش (أونلاين)" };

/** What the term costs right now: the launch price while places are left, otherwise the official one. */
export async function termOffer(svc: SupabaseClient): Promise<{ price: number; list: number; left: number }> {
  const list = PLANS.term.price;
  const { data } = await svc.rpc("launch_offer");
  const price = Number(data?.price), left = Number(data?.left) || 0;
  return left > 0 && price > 0 && price < list ? { price, list, left } : { price: list, list, left: 0 };
}

async function openAccess(svc: SupabaseClient, r: any) {
  const plan: PlanId = isPlan(r.plan) ? r.plan : "term";
  const must = ({ error }: { error: any }) => { if (error) throw new Error(`open_access ${error.message}`); };
  const terms = await termSettings(svc);
  if (ALL_SUBJECTS.includes(plan)) {
    const { data: a } = await svc.from("student_access").select("paid_until").eq("user_id", r.user_id).maybeSingle();
    const until = accessUntil(plan, new Date(), a?.paid_until ? new Date(a.paid_until) : null, terms);
    // The database copies this onto every subject he has, and onto the ones he adds later.
    must(await svc.from("student_access").upsert({ user_id: r.user_id, paid_until: until.toISOString(), plan: ACCESS_OF[plan], updated_at: new Date().toISOString() }));
    return;
  }
  const { data: s } = await svc.from("subjects").select("paid_until").eq("id", r.subject_id).single();
  const until = accessUntil(plan, new Date(), s?.paid_until ? new Date(s.paid_until) : null, terms);
  must(await svc.from("subjects").update({ paid_until: until.toISOString(), access_plan: ACCESS_OF[plan] }).eq("id", r.subject_id));
  // A bundle opens this subject and leaves credits for the others, valid until the same term ends.
  if (plan === "bundle3") {
    must(await svc.from("subject_credits").insert({ user_id: r.user_id, request_id: r.id, total: PLANS.bundle3.credits ?? 3, used: 1, expires_at: until.toISOString() }));
  }
}

/**
 * A payment EasyKash confirmed (signed callback, or our own question to it). Opens the access by itself.
 * Money that arrives for an expired request still counts. Paying twice or too little is left for the admin.
 */
export async function settleOnline(svc: SupabaseClient, reference: string, paid: { amount: number; txn: string; sender: string }): Promise<string> {
  const ref = reference.match(/^M3-\d{6}/)?.[0];
  const { data: r, error: e0 } = ref ? await svc.from("payment_requests").select("*").eq("ref", ref).maybeSingle() : { data: null, error: null };
  if (e0) throw new Error(e0.message);
  const warn = (text: string) => tg("sendMessage", { chat_id: ADMIN_CHAT(), text });
  if (!r) { await warn(`⚠️ إيزي كاش بعتت دفعة مالهاش طلب عندنا: ${reference.slice(0, 40)}`); return "unknown"; }
  const txn = paid.txn || `online-${r.ref}`;
  if (r.status === "approved") {
    if (r.txn_ref !== txn) await warn(`⚠️ الطالب دفع مرتين للطلب ${r.ref} (${paid.amount} جنيه، عملية ${txn}). راجعها ورجّعله الزيادة.`);
    return "already";
  }
  if (!(paid.amount >= r.amount)) {
    await warn(`⚠️ دفعة أونلاين ناقصة للطلب ${r.ref}: وصل ${paid.amount} والمطلوب ${r.amount}. متفتحتش لوحدها.`);
    return "short";
  }
  const { error } = await svc.from("payment_requests")
    .update({ status: "submitted", method: "easykash", txn_ref: txn, sender: paid.sender.slice(0, 60) || "online", submitted_at: new Date().toISOString() })
    .eq("id", r.id).in("status", ["pending", "submitted", "expired", "rejected"]);
  if (error) throw new Error(error.message);
  const done = await reviewPayment(svc, r.id, true, "", null);
  if (done) await warn(`✅ دفع أونلاين: ${r.amount} جنيه (${PLAN_AR[r.plan] ?? r.plan})، الطلب ${r.ref}. اتفتحله لوحده.`);
  return done ? "opened" : "already";
}

/**
 * Approve or reject a submitted request. Only a request still in "submitted" changes,
 * so pressing a button twice (web or Telegram) never extends access twice.
 */
export async function reviewPayment(svc: SupabaseClient, requestId: string, approve: boolean, reason: string, reviewerId: string | null) {
  const { data: r } = await svc.from("payment_requests")
    .update({ status: approve ? "approved" : "rejected", reject_reason: approve ? null : reason, reviewed_at: new Date().toISOString(), reviewed_by: reviewerId })
    .eq("id", requestId).eq("status", "submitted").select("*").maybeSingle();
  if (!r) return null;
  // Discounts reserved for this request: used when approved, back to the student when rejected.
  if (approve) await svc.from("discounts").update({ status: "used", used_at: new Date().toISOString() }).eq("request_id", r.id).eq("status", "reserved");
  else await svc.from("discounts").update({ status: "available", request_id: null }).eq("request_id", r.id).eq("status", "reserved");
  if (approve) {
    try { await openAccess(svc, r); }
    catch (e) {
      // Never leave a paid student locked behind an "approved" request: put it back so it can be approved again.
      await svc.from("payment_requests").update({ status: "submitted" }).eq("id", r.id);
      throw e;
    }
  }
  return r;
}

/* ---------------- Telegram ---------------- */
const TOKEN = () => Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
export const ADMIN_CHAT = () => Deno.env.get("TELEGRAM_CHAT_ID") ?? "";

export async function tg(method: string, payload: Record<string, unknown>) {
  if (!TOKEN()) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch {
    return null;   // notifications are best effort; the web admin page still works
  }
}

export function requestText(r: any, studentName?: string, subjectName?: string) {
  return [
    `💳 طلب دفع ${r.ref}`,
    studentName ? `الطالب: ${studentName}` : "",
    subjectName ? `المادة: ${subjectName}` : "",
    `النوع: ${PLAN_AR[r.plan] ?? r.plan}`,
    `المبلغ: ${r.amount} جنيه عن طريق ${METHOD_AR[r.method] ?? r.method}`,
    `من: ${r.sender}`,
    `رقم العملية: ${r.txn_ref}`,
    "",
    "اتأكد من رسالة المحفظة إن المبلغ ورقم العملية والرقم مطابقين، وبعدين دوس.",
  ].filter((l, i) => l || i === 7).join("\n");
}

export const reviewButtons = (id: string) => ({
  inline_keyboard: [
    [{ text: "✅ تأكيد وفتح الاشتراك", callback_data: `ap:${id}` }],
    [{ text: "❌ رفض: الفلوس ما وصلتش", callback_data: `r1:${id}` }, { text: "❌ رفض: المبلغ ناقص", callback_data: `r2:${id}` }],
  ],
});

export const REJECT_REASONS: Record<string, string> = {
  r1: "التحويل ما وصلش. اتأكد من الرقم ورقم العملية وابعت تاني.",
  r2: "المبلغ اللي وصل أقل من المطلوب.",
};

/** Sends the request (and receipt photo if any) to the admin chat with approve/reject buttons. */
export async function notifyAdminForReview(svc: SupabaseClient, r: any) {
  if (!TOKEN() || !ADMIN_CHAT()) return;
  const [{ data: p }, { data: s }] = await Promise.all([
    svc.from("profiles").select("full_name").eq("id", r.user_id).maybeSingle(),
    svc.from("subjects").select("name").eq("id", r.subject_id).maybeSingle(),
  ]);
  const text = requestText(r, p?.full_name, s?.name);
  if (r.receipt_path) {
    const { data: signed } = await svc.storage.from("receipts").createSignedUrl(r.receipt_path, 600);
    if (signed?.signedUrl) {
      const sent = await tg("sendPhoto", { chat_id: ADMIN_CHAT(), photo: signed.signedUrl, caption: text, reply_markup: reviewButtons(r.id) });
      if (sent?.ok) return;
    }
  }
  await tg("sendMessage", { chat_id: ADMIN_CHAT(), text, reply_markup: reviewButtons(r.id) });
}
