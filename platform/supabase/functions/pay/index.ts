// Manual payments via Vodafone Cash / InstaPay.
// Price, reference codes and activation are decided here on the server only. A receipt never activates anything:
// a subject opens only after an admin compares the request with the money that actually arrived and approves it.
import { json, serviceClient, str, studentClient } from "../_shared/common.ts";
import { ADMIN_CHAT, notifyAdminForReview, reviewPayment, termSettings, tg } from "../_shared/payments.ts";
import { accessUntil, cleanTerms, isPlan, PLANS, type PlanId } from "../_shared/plans.ts";
import { fraudText, runFraudCheck, withFraud, type FraudKind } from "../_shared/fraud.ts";

/** Fraud check after the response is sent; the result goes next to the request and to Telegram. */
function checkLater(kind: FraudKind, id: string, label: string) {
  const job = runFraudCheck(serviceClient(), kind, id)
    .then((f) => (f ? tg("sendMessage", { chat_id: ADMIN_CHAT(), text: fraudText(f, label) }) : null))
    .catch((e) => console.error("fraud_err", String(e)));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(job);
}

const PRICE = PLANS.term.price;   // the regular (term) price; the summer course has its own
const SHARE_DISCOUNT = Number(Deno.env.get("SHARE_DISCOUNT_EGP") ?? "50");
const EXPIRE_HOURS = 48;
const MAX_OPEN = 3;
const UUID = /^[0-9a-f-]{36}$/;
const PAY_TO = {
  vodafone_cash: Deno.env.get("PAY_VODAFONE_CASH") ?? "",
  instapay: Deno.env.get("PAY_INSTAPAY") ?? "",
};

// Optional payment links (e.g. an InstaPay payment link). Shown as a QR code + a button. Only https links are accepted.
const httpsOnly = (v: string | undefined) => (v && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : "");
const PAY_LINKS = {
  vodafone_cash: httpsOnly(Deno.env.get("PAY_VODAFONE_CASH_LINK")),
  instapay: httpsOnly(Deno.env.get("PAY_INSTAPAY_LINK")),
};

const newRef = () => `M3-${crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const student = await studentClient(req);
  if (!student) return json(req, { error: "unauthorized" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }

  const svc = serviceClient();
  const uid = student.userId;
  const action = str(body?.action, 20);

  // Expire stale requests on every call (cheap; keeps the queue clean without a cron job).
  const { data: expired } = await svc.from("payment_requests").update({ status: "expired" })
    .eq("status", "pending").lt("created_at", new Date(Date.now() - EXPIRE_HOURS * 3600e3).toISOString()).select("id");
  if (expired?.length) await releaseDiscounts(svc, expired.map((r: any) => r.id));

  if (action === "info") {
    await svc.rpc("claim_email_discounts", { p_user: uid });   // discounts given before this student signed up
    const { data: ds } = await svc.from("discounts").select("id, kind, amount, note").eq("user_id", uid).eq("status", "available");
    const fixedAvail = (ds ?? []).filter((d: any) => d.kind !== "percent").reduce((n: number, d: any) => n + d.amount, 0);
    const pctAvail = Math.max(0, ...(ds ?? []).filter((d: any) => d.kind === "percent").map((d: any) => d.amount));
    // If this subject already has an open request, show the price that request really asks for.
    const infoSubject = str(body?.subject_id, 40);
    const { data: openReq } = UUID.test(infoSubject)
      ? await svc.from("payment_requests").select("amount, original_amount, plan").eq("user_id", uid).eq("subject_id", infoSubject).in("status", ["pending", "submitted"]).maybeSingle()
      : { data: null };
    const offFor = (price: number) => Math.min(price, fixedAvail) + Math.round((Math.max(0, price - fixedAvail) * pctAvail) / 100);
    const availableOff = offFor(PRICE);
    // Both ways to open the subject, each with its price, its discount and the date it would stay open until.
    const terms = await termSettings(svc);
    const now = new Date();
    const plans = (Object.keys(PLANS) as PlanId[]).map((id) => ({
      id, price: PLANS[id].price, days: PLANS[id].days ?? null,
      discount: openReq?.plan === id ? (openReq.original_amount ?? PLANS[id].price) - openReq.amount : offFor(PLANS[id].price),
      until: accessUntil(id, now, null, terms).toISOString(),
    }));
    const { data: claim } = await svc.from("share_claims").select("status, reject_reason, created_at").eq("user_id", uid)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    return json(req, { price: PRICE, plans, open_plan: openReq?.plan ?? null, pay_to: PAY_TO, pay_links: PAY_LINKS,
      discounts: ds ?? [], discount_total: Math.min(PRICE, openReq ? (openReq.original_amount ?? PRICE) - openReq.amount : availableOff), discount_percent: pctAvail,
      share_discount: SHARE_DISCOUNT, share_post_url: httpsOnly(Deno.env.get("SHARE_POST_URL")), share_claim: claim ?? null });
  }

  if (action === "share_claim") {
    const path = str(body?.screenshot_path, 200);
    const postUrl = str(body?.post_url, 300);
    if (!path.startsWith(`${uid}/`) || (postUrl && !/^https:\/\/\S+$/.test(postUrl))) return json(req, { error: "bad_request" }, 400);
    const { data, error } = await svc.from("share_claims").insert({ user_id: uid, screenshot_path: path, post_url: postUrl }).select("*").single();
    if (error) return json(req, { error: error.code === "23505" ? "already_claimed" : "upstream" }, error.code === "23505" ? 409 : 500);
    await tg("sendMessage", { chat_id: ADMIN_CHAT(), text: `📣 طلب خصم شير جديد. راجعه من لوحة التحكم.` });
    checkLater("share", data.id, "طلب الشير");
    return json(req, { claim: data });
  }

  if (action === "create") {
    const subjectId = str(body?.subject_id, 40);
    const method = str(body?.method, 20);
    const plan: PlanId = isPlan(body?.plan) ? body.plan : "term";
    const price = PLANS[plan].price;
    if (!UUID.test(subjectId) || !(method in PAY_TO) || !PAY_TO[method as keyof typeof PAY_TO]) return json(req, { error: "bad_request" }, 400);
    const { data: subject } = await student.db.from("subjects").select("id, paid_until").eq("id", subjectId).maybeSingle();
    if (!subject) return json(req, { error: "not_found" }, 404);
    if (subject.paid_until && new Date(subject.paid_until) > new Date()) return json(req, { error: "already_paid" }, 409);

    const { count } = await svc.from("payment_requests").select("id", { count: "exact", head: true })
      .eq("user_id", uid).in("status", ["pending", "submitted"]);
    if ((count ?? 0) >= MAX_OPEN) return json(req, { error: "too_many_open" }, 429);

    // Reuse an open request for the same subject instead of piling up new ones.
    const { data: open } = await svc.from("payment_requests").select("*")
      .eq("user_id", uid).eq("subject_id", subjectId).in("status", ["pending", "submitted"]).maybeSingle();
    if (open && open.status === "pending" && (open.plan ?? "term") !== plan) {
      // The student switched between term and summer before paying: drop the old request and start a new one.
      await svc.from("payment_requests").update({ status: "expired" }).eq("id", open.id).eq("status", "pending");
      await releaseDiscounts(svc, [open.id]);
    } else if (open) {
      // A discount that arrived after the request was opened still applies, as long as nothing was sent yet.
      if (open.status === "pending") {
        const r = await applyDiscounts(svc, uid, open);
        if (r.free) return json(req, { request: r.request, free: true });
        return json(req, { request: r.request, pay_to: PAY_TO[r.request.method as keyof typeof PAY_TO] });
      }
      return json(req, { request: open, pay_to: PAY_TO[open.method as keyof typeof PAY_TO] });
    }

    for (let i = 0; i < 5; i++) {
      const { data, error } = await svc.from("payment_requests")
        .insert({ user_id: uid, subject_id: subjectId, ref: newRef(), amount: price, original_amount: price, method, plan }).select("*").single();
      if (error) continue;
      const r = await applyDiscounts(svc, uid, data);
      if (r.free) return json(req, { request: r.request, free: true });
      return json(req, { request: r.request, pay_to: PAY_TO[method as keyof typeof PAY_TO] });
    }
    return json(req, { error: "upstream" }, 500);
  }

  if (action === "submit") {
    const requestId = str(body?.request_id, 40);
    const sender = str(body?.sender, 60);
    const txnRef = str(body?.txn_ref, 60);
    const receiptPath = str(body?.receipt_path, 200);
    if (!UUID.test(requestId) || sender.length < 4 || txnRef.length < 4) return json(req, { error: "bad_request" }, 400);
    if (!receiptPath) return json(req, { error: "receipt_required" }, 400);          // a screenshot of the transfer is required
    if (!receiptPath.startsWith(`${uid}/`)) return json(req, { error: "bad_request" }, 400);

    const { data: r } = await svc.from("payment_requests").select("*").eq("id", requestId).eq("user_id", uid).maybeSingle();
    if (!r) return json(req, { error: "not_found" }, 404);
    if (r.status !== "pending") return json(req, { error: "bad_state" }, 409);

    const { data, error } = await svc.from("payment_requests")
      .update({ sender, txn_ref: txnRef, receipt_path: receiptPath || null, status: "submitted", submitted_at: new Date().toISOString() })
      .eq("id", requestId).eq("status", "pending").select("*").single();
    if (error) return json(req, { error: error.code === "23505" ? "duplicate_txn" : "upstream" }, error.code === "23505" ? 409 : 500);

    await notifyAdminForReview(svc, data);
    checkLater("payment", data.id, `إيصال ${data.ref}`);
    return json(req, { request: data });
  }

  // ---------------- admin ----------------
  const { data: admin } = await svc.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
  if (action === "am_admin") return json(req, { admin: !!admin });
  if (!admin) return json(req, { error: "forbidden" }, 403);

  if (action === "admin_list") {
    const status = ["submitted", "approved", "rejected"].includes(body?.status) ? body.status : "submitted";
    const { data } = await svc.from("payment_requests")
      .select("id, ref, amount, method, plan, sender, txn_ref, receipt_path, status, reject_reason, created_at, submitted_at, subject:subjects(name), user_id")
      .eq("status", status).order("submitted_at", { ascending: status === "submitted" }).limit(100);
    const rows = await Promise.all((data ?? []).map(async (r: any) => {
      let receipt_url = null;
      if (r.receipt_path) {
        const { data: s } = await svc.storage.from("receipts").createSignedUrl(r.receipt_path, 600);
        receipt_url = s?.signedUrl ?? null;
      }
      const { data: p } = await svc.from("profiles").select("full_name, university, faculty").eq("id", r.user_id).maybeSingle();
      return { ...r, receipt_url, student: p };
    }));
    return json(req, { requests: await withFraud(svc, "payment", rows) });
  }

  if (action === "admin_review") {
    const requestId = str(body?.request_id, 40);
    const approve = body?.approve === true;
    const reason = str(body?.reason, 200);
    if (!UUID.test(requestId) || (!approve && !reason)) return json(req, { error: "bad_request" }, 400);

    const r = await reviewPayment(svc, requestId, approve, reason, uid);
    if (!r) return json(req, { error: "bad_state" }, 409);   // already reviewed: approving twice does nothing
    return json(req, { request: r });
  }

  // Term end dates (month-day, every year) and the minimum days a late payer keeps access.
  if (action === "admin_terms") {
    if (body?.value) {
      const v = cleanTerms(body.value);
      const { error } = await svc.from("app_settings").upsert({ key: "term_ends", value: v, updated_at: new Date().toISOString() });
      if (error) return json(req, { error: "upstream" }, 500);
    }
    const terms = await termSettings(svc);
    return json(req, { terms, prices: PLANS, term_until_now: accessUntil("term", new Date(), null, terms).toISOString() });
  }

  if (action === "admin_discount_grant") {
    const email = str(body?.email, 200).toLowerCase();
    const percent = Math.round(Number(body?.percent));
    const isPercent = percent >= 1 && percent <= 100;
    const amount = isPercent ? percent : Math.round(Number(body?.amount));
    const note = str(body?.note, 200);
    if (!email.includes("@") || !(isPercent || (amount >= 1 && amount <= PRICE))) return json(req, { error: "bad_request" }, 400);
    // No account yet: keep the discount on the email; it moves to the account when they sign up.
    const { data: target } = await svc.rpc("user_id_by_email", { p_email: email });
    const { data, error } = await svc.from("discounts").insert({ user_id: target ?? null, email, kind: isPercent ? "percent" : "personal", amount, note, created_by: uid }).select("*").single();
    if (error) return json(req, { error: "upstream" }, 500);
    if (target) await svc.rpc("claim_email_discounts", { p_user: target });   // already signed up but email confirmed later
    return json(req, { discount: data, waiting_signup: !target });
  }

  if (action === "admin_discounts") {
    const { data } = await svc.from("discounts").select("id, user_id, email, kind, amount, note, status, created_at, used_at")
      .order("created_at", { ascending: false }).limit(200);
    const rows = await Promise.all((data ?? []).map(async (d: any) => {
      if (!d.user_id) return { ...d, student: null, waiting_signup: true };
      const { data: p } = await svc.from("profiles").select("full_name, university").eq("id", d.user_id).maybeSingle();
      const { data: e } = await svc.rpc("email_by_user_id", { p_user: d.user_id });
      return { ...d, student: p, email: e ?? d.email };
    }));
    return json(req, { discounts: rows });
  }

  if (action === "admin_discount_revoke") {
    const id = str(body?.id, 40);
    if (!UUID.test(id)) return json(req, { error: "bad_request" }, 400);
    const { data } = await svc.from("discounts").update({ status: "revoked" }).eq("id", id).eq("status", "available").select("id").maybeSingle();
    if (!data) return json(req, { error: "bad_state" }, 409);   // reserved/used discounts can't be revoked
    return json(req, { ok: true });
  }

  if (action === "admin_share_claims") {
    const status = ["pending", "approved", "rejected"].includes(body?.status) ? body.status : "pending";
    const { data } = await svc.from("share_claims").select("*").eq("status", status).order("created_at").limit(100);
    const rows = await Promise.all((data ?? []).map(async (c: any) => {
      const { data: s } = await svc.storage.from("shares").createSignedUrl(c.screenshot_path, 600);
      const { data: p } = await svc.from("profiles").select("full_name, university").eq("id", c.user_id).maybeSingle();
      return { ...c, screenshot_url: s?.signedUrl ?? null, student: p };
    }));
    return json(req, { claims: await withFraud(svc, "share", rows) });
  }

  if (action === "admin_fraud_recheck") {
    const kind = body?.kind === "share" ? "share" : "payment";
    const id = str(body?.id, 40);
    if (!UUID.test(id)) return json(req, { error: "bad_request" }, 400);
    const f = await runFraudCheck(svc, kind, id);
    return f ? json(req, { fraud: f }) : json(req, { error: "not_found" }, 404);
  }

  if (action === "admin_share_review") {
    const id = str(body?.id, 40);
    const approve = body?.approve === true;
    const reason = str(body?.reason, 200);
    if (!UUID.test(id) || (!approve && !reason)) return json(req, { error: "bad_request" }, 400);
    const { data: c } = await svc.from("share_claims")
      .update({ status: approve ? "approved" : "rejected", reject_reason: approve ? null : reason, reviewed_at: new Date().toISOString(), reviewed_by: uid })
      .eq("id", id).eq("status", "pending").select("*").maybeSingle();
    if (!c) return json(req, { error: "bad_state" }, 409);
    if (approve) await svc.from("discounts").insert({ user_id: c.user_id, kind: "share", amount: SHARE_DISCOUNT, note: "share", created_by: uid });
    return json(req, { claim: c });
  }

  return json(req, { error: "bad_request" }, 400);
});

/**
 * Reserves the student's available discounts for one pending request, one row at a time (so two requests opened
 * at the same moment can never both use the same discount), only as many as the price needs, then sets the amount.
 * Fully covered: the request is approved on the spot (nothing to transfer).
 */
async function applyDiscounts(svc: any, uid: string, request: any): Promise<{ request: any; free: boolean }> {
  const price = request.original_amount ?? PRICE;
  await svc.rpc("claim_email_discounts", { p_user: uid });
  // Fixed discounts (personal / share): used once. Reserved row by row so two requests can't share one.
  const { data: mine } = await svc.from("discounts").select("amount").eq("request_id", request.id).eq("status", "reserved");
  let fixed = (mine ?? []).reduce((n: number, d: any) => n + d.amount, 0);
  const { data: ds } = await svc.from("discounts").select("id, kind, amount").eq("user_id", uid).eq("status", "available").order("created_at");
  for (const d of (ds ?? []).filter((x: any) => x.kind !== "percent")) {
    if (fixed >= price) break;
    const { data: got } = await svc.from("discounts").update({ status: "reserved", request_id: request.id })
      .eq("id", d.id).eq("status", "available").select("id").maybeSingle();
    if (got) fixed += d.amount;
  }
  // Percent discount: never used up, applies to every subject until the admin revokes it (the best one wins).
  const pct = Math.max(0, ...(ds ?? []).filter((x: any) => x.kind === "percent").map((x: any) => x.amount));
  const remaining = Math.max(0, price - fixed);
  const amount = Math.max(0, remaining - Math.round((remaining * pct) / 100));
  if (amount === request.amount) return { request, free: false };
  if (amount > 0) {
    const { data } = await svc.from("payment_requests").update({ amount }).eq("id", request.id).eq("status", "pending").select("*").single();
    return { request: data ?? request, free: false };
  }
  await svc.from("payment_requests").update({ amount: 0, status: "submitted", sender: "discount", txn_ref: `free-${request.ref}`, submitted_at: new Date().toISOString() })
    .eq("id", request.id).eq("status", "pending");
  const r = await reviewPayment(svc, request.id, true, "", null);
  return { request: r ?? request, free: true };
}

async function releaseDiscounts(svc: any, requestIds: string[]) {
  await svc.from("discounts").update({ status: "available", request_id: null }).in("request_id", requestIds).eq("status", "reserved");
}
