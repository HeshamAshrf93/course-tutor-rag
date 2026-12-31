// Payments: manual (Vodafone Cash / InstaPay), or online through EasyKash when its keys are set.
// Price, reference codes and activation are decided here on the server only. A receipt never activates anything:
// a subject opens only after an admin compares the request with the money that actually arrived and approves it.
import { json, serviceClient, str, studentClient, serve } from "../_shared/common.ts";
import { ADMIN_CHAT, notifyAdminForReview, reviewPayment, settleOnline, termOffer, termSettings, tg } from "../_shared/payments.ts";
import { accessUntil, ALL_SUBJECTS, cleanReview, cleanTerms, isPlan, PLANS, reviewWindow, type PlanId } from "../_shared/plans.ts";
import { discountRows, pickDiscounts } from "../_shared/discounts.ts";
import { checkout, easykashOn, inquire } from "../_shared/easykash.ts";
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

const SITE = (Deno.env.get("SITE_URL") ?? "https://mo3ed.abp-ai.org").replace(/\/+$/, "");
const isMethod = (m: string) => (m === "easykash" ? easykashOn() : m in PAY_TO && !!PAY_TO[m as keyof typeof PAY_TO]);
/** Prices at this moment. Upgrading a review costs the difference to what the term costs now. */
async function pricesNow(svc: any) {
  const offer = await termOffer(svc);
  const of = (id: PlanId) => id === "term" ? offer.price : id === "upgrade" ? Math.max(0, offer.price - PLANS.review.price) : PLANS[id].price;
  return { offer, of };
}
/** One subscription covers all subjects, so an open request for it counts wherever the student opened it from. */
const OPEN_FOR = (subjectId: string) => `subject_id.eq.${subjectId},plan.in.(${ALL_SUBJECTS.join(",")})`;
const newRef = () => `M3-${crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000}`;

serve("pay", async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const student = await studentClient(req);
  if (!student) return json(req, { error: "unauthorized" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }

  const svc = serviceClient();
  const uid = student.userId;
  const action = str(body?.action, 40);

  // Expire stale requests on every call (cheap; keeps the queue clean without a cron job).
  const { data: expired } = await svc.from("payment_requests").update({ status: "expired" })
    .eq("status", "pending").lt("created_at", new Date(Date.now() - EXPIRE_HOURS * 3600e3).toISOString()).select("id");
  if (expired?.length) await releaseDiscounts(svc, expired.map((r: any) => r.id));

  const reviewSettings = async () => {
    const { data } = await svc.from("app_settings").select("value").eq("key", "review_windows").maybeSingle();
    return cleanReview(data?.value);
  };

  if (action === "use_credit") {
    const subjectId = str(body?.subject_id, 40);
    if (!UUID.test(subjectId)) return json(req, { error: "bad_request" }, 400);
    const { data, error } = await student.db.rpc("use_subject_credit", { p_subject: subjectId });
    if (error) return json(req, { error: "upstream" }, 500);
    if (!data?.ok) return json(req, { error: data?.error ?? "upstream" }, 409);
    return json(req, data);
  }

  if (action === "info") {
    await svc.rpc("claim_email_discounts", { p_user: uid });   // discounts given before this student signed up
    const { data: ds } = await svc.from("discounts").select("id, kind, amount, note, plans, batch").eq("user_id", uid).eq("status", "available").order("created_at");
    const pctAvail = Math.max(0, ...(ds ?? []).filter((d: any) => d.kind === "percent").map((d: any) => d.amount));
    // If this subject already has an open request, show the price that request really asks for.
    const infoSubject = str(body?.subject_id, 40);
    const { data: openReq } = UUID.test(infoSubject)
      ? await svc.from("payment_requests").select("amount, original_amount, plan").eq("user_id", uid).or(OPEN_FOR(infoSubject)).in("status", ["pending", "submitted"]).order("created_at", { ascending: false }).limit(1).maybeSingle()
      : { data: null };
    const { offer, of } = await pricesNow(svc);
    const priceOf = (id: PlanId) => (openReq?.plan === id ? openReq.original_amount ?? of(id) : of(id));
    const offFor = (id: PlanId) => of(id) - pickDiscounts(of(id), id, [], ds ?? []).amount;
    const availableOff = offFor("term");
    // Both ways to open the subject, each with its price, its discount and the date it would stay open until.
    const terms = await termSettings(svc);
    const now = new Date();
    const review = reviewWindow(now, terms, await reviewSettings());
    const { data: subj } = UUID.test(infoSubject)
      ? await svc.from("subjects").select("paid_until, access_plan").eq("id", infoSubject).eq("user_id", uid).maybeSingle()
      : { data: null };
    const isReview = subj?.access_plan === "review" && subj.paid_until && new Date(subj.paid_until) > now;
    // A review-only student can only move up and pay the difference; otherwise every way to open it.
    const ids: PlanId[] = isReview ? ["upgrade"] : ["term", "review", "summer"];
    const plans = ids.map((id) => ({
      id, price: priceOf(id), list: id === "term" ? offer.list : null, places_left: id === "term" && priceOf(id) < offer.list ? offer.left : null, days: PLANS[id].days ?? null, credits: PLANS[id].credits ?? null,
      discount: openReq?.plan === id ? priceOf(id) - openReq.amount : offFor(id),
      until: (id === "review" && !review.open ? review.closes : accessUntil(id, now, null, terms)).toISOString(),
      available: id !== "review" || review.open,
      opens_at: id === "review" && !review.open ? review.opens.toISOString() : null,
    }));
    const { data: cr } = await svc.from("subject_credits").select("total, used, expires_at").eq("user_id", uid).gt("expires_at", now.toISOString());
    const credits = (cr ?? []).reduce((n: number, c: any) => n + (c.total - c.used), 0);
    const { data: claim } = await svc.from("share_claims").select("status, reject_reason, created_at").eq("user_id", uid)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    return json(req, { price: of("term"), plans, online: easykashOn(), open_plan: openReq?.plan ?? null, credits, review_only: !!isReview, pay_to: PAY_TO, pay_links: PAY_LINKS,
      discounts: ds ?? [], discount_total: openReq ? Math.max(0, (openReq.original_amount ?? openReq.amount) - openReq.amount) : availableOff, discount_percent: pctAvail,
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
    if (!UUID.test(subjectId) || !isMethod(method) || plan === "bundle3") return json(req, { error: "bad_request" }, 400);
    const { data: subject } = await student.db.from("subjects").select("id, paid_until, access_plan").eq("id", subjectId).maybeSingle();
    if (!subject) return json(req, { error: "not_found" }, 404);
    const openNow = subject.paid_until && new Date(subject.paid_until) > new Date();
    const reviewOnly = openNow && subject.access_plan === "review";
    if (openNow && !(reviewOnly && plan === "upgrade")) return json(req, { error: "already_paid" }, 409);
    if (plan === "upgrade" && !reviewOnly) return json(req, { error: "bad_request" }, 400);
    if (plan === "review" && !reviewWindow(new Date(), await termSettings(svc), await reviewSettings()).open) return json(req, { error: "review_closed" }, 409);

    /** The student may change how he pays until he has paid. Online needs a payment page for the current amount. */
    const ready = async (r: any, how: string) => {
      if (r.method !== how) {
        const { data } = await svc.from("payment_requests").update({ method: how }).eq("id", r.id).eq("status", "pending").select("*").maybeSingle();
        r = data ?? r;
      }
      if (r.method !== "easykash") return json(req, { request: r, pay_to: PAY_TO[r.method as keyof typeof PAY_TO] });
      if (r.checkout_url) return json(req, { request: r, checkout_url: r.checkout_url });
      const [{ data: p }, { data: email }] = await Promise.all([
        svc.from("profiles").select("full_name, phone").eq("id", uid).maybeSingle(), svc.rpc("email_by_user_id", { p_user: uid })]);
      const ref = `${r.ref}-${Date.now().toString(36)}`;
      try {
        const url = await checkout({ ref, amount: r.amount, name: p?.full_name || "Mo3ed student", email: email ?? "", mobile: p?.phone ?? "", back: `${SITE}/?pay_back=${subjectId}` });
        const { data } = await svc.from("payment_requests").update({ checkout_url: url, checkout_ref: ref }).eq("id", r.id).select("*").single();
        return json(req, { request: data ?? r, checkout_url: url });
      } catch (e) {
        console.error("checkout_failed", (e as Error).message);
        return json(req, { error: "online_down" }, 502);
      }
    };

    const { count } = await svc.from("payment_requests").select("id", { count: "exact", head: true })
      .eq("user_id", uid).in("status", ["pending", "submitted"]);
    if ((count ?? 0) >= MAX_OPEN) return json(req, { error: "too_many_open" }, 429);

    // Reuse an open request instead of piling up new ones (or paying twice for the same subscription from two subjects).
    const { data: open } = await svc.from("payment_requests").select("*")
      .eq("user_id", uid).or(OPEN_FOR(subjectId)).in("status", ["pending", "submitted"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (open && open.status === "pending" && (open.plan ?? "term") !== plan) {
      // The student switched between term and summer before paying: drop the old request and start a new one.
      await svc.from("payment_requests").update({ status: "expired" }).eq("id", open.id).eq("status", "pending");
      await releaseDiscounts(svc, [open.id]);
    } else if (open) {
      // A discount that arrived after the request was opened still applies, as long as nothing was sent yet.
      if (open.status === "pending") {
        const r = await applyDiscounts(svc, uid, open);
        if (r.free) return json(req, { request: r.request, free: true });
        return await ready(r.request, method);
      }
      return json(req, { request: open, pay_to: PAY_TO[open.method as keyof typeof PAY_TO] });
    }

    const price = (await pricesNow(svc)).of(plan);
    for (let i = 0; i < 5; i++) {
      const { data, error } = await svc.from("payment_requests")
        .insert({ user_id: uid, subject_id: subjectId, ref: newRef(), amount: price, original_amount: price, method, plan }).select("*").single();
      if (error) continue;
      const r = await applyDiscounts(svc, uid, data);
      if (r.free) return json(req, { request: r.request, free: true });
      return await ready(r.request, method);
    }
    return json(req, { error: "upstream" }, 500);
  }

  // Back from EasyKash's page: ask EasyKash itself, in case its callback is late. What the browser says is not trusted.
  if (action === "online_check") {
    const requestId = str(body?.request_id, 40);
    if (!UUID.test(requestId)) return json(req, { error: "bad_request" }, 400);
    const mine = () => svc.from("payment_requests").select("*").eq("id", requestId).eq("user_id", uid).maybeSingle();
    const { data: r } = await mine();
    if (!r) return json(req, { error: "not_found" }, 404);
    if (r.status !== "approved" && r.checkout_ref && easykashOn()) {
      const p = await inquire(r.checkout_ref);
      if (p && (p.status === "PAID" || p.status === "DELIVERED")) await settleOnline(svc, r.checkout_ref, { amount: p.amount, txn: p.txn, sender: p.mobile });
    }
    const { data: now } = await mine();
    return json(req, { request: now ?? r });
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
    if (r.status !== "pending" || r.method === "easykash") return json(req, { error: "bad_state" }, 409);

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
    if (body?.review) {
      const { error } = await svc.from("app_settings").upsert({ key: "review_windows", value: cleanReview(body.review), updated_at: new Date().toISOString() });
      if (error) return json(req, { error: "upstream" }, 500);
    }
    const terms = await termSettings(svc);
    const review = await reviewSettings();
    const w = reviewWindow(new Date(), terms, review);
    return json(req, { terms, review, review_now: { open: w.open, opens: w.opens.toISOString(), closes: w.closes.toISOString() },
      prices: PLANS, offer: await termOffer(svc), term_until_now: accessUntil("term", new Date(), null, terms).toISOString() });
  }

  // Shared past-exams bank: the admin approves or rejects what students shared (the sharer stays anonymous to students).
  if (action === "admin_bank") {
    const decide = str(body?.decide, 10), id = str(body?.id, 40);
    if (decide && UUID.test(id) && (decide === "approve" || decide === "reject")) {
      const patch: any = { status: decide === "approve" ? "approved" : "rejected", reviewed_at: new Date().toISOString() };
      if (decide === "approve" && body?.subject_name) {
        const name = str(body.subject_name, 120);
        if (name) { patch.subject_name = name; const { data: k } = await svc.rpc("norm_subject", { t: name }); if (k) patch.subject_key = k; }
      }
      if (decide === "approve" && body?.year && Number(body.year) >= 2000 && Number(body.year) <= 2100) patch.year = Number(body.year);
      await svc.from("exam_bank").update(patch).eq("id", id);
    }
    const status = ["pending", "approved", "rejected"].includes(body?.status) ? body.status : "pending";
    const { data } = await svc.from("exam_bank").select("id, university, subject_name, year, title, body, status, created_at")
      .eq("status", status).order("created_at", { ascending: false }).limit(60);
    return json(req, { exams: data ?? [] });
  }

  if (action === "admin_discount_grant") {
    const email = str(body?.email, 200).toLowerCase();
    const note = str(body?.note, 200);
    const give = discountRows(body, PLANS);
    if (!email.includes("@") || !give) return json(req, { error: "bad_request" }, 400);
    // No account yet: keep the discount on the email; it moves to the account when they sign up.
    const { data: target } = await svc.rpc("user_id_by_email", { p_email: email });
    const { data, error } = await svc.from("discounts").insert(give.map((g) => ({ ...g, user_id: target ?? null, email, note, created_by: uid }))).select("*");
    if (error) return json(req, { error: "upstream" }, 500);
    if (target) await svc.rpc("claim_email_discounts", { p_user: target });   // already signed up but email confirmed later
    return json(req, { discount: data[0], count: data.length, waiting_signup: !target });
  }

  if (action === "admin_discounts") {
    const { data } = await svc.from("discounts").select("id, user_id, email, kind, amount, plans, batch, note, status, created_at, used_at")
      .order("created_at", { ascending: false }).limit(500);
    // Subjects given together show as one line with how many are left.
    const groups = new Map<string, any>();
    for (const d of data ?? []) {
      const g = groups.get(d.batch ?? d.id);
      if (!g) groups.set(d.batch ?? d.id, { ...d, subjects: 1, left: d.status === "available" ? 1 : 0 });
      else { g.subjects++; if (d.status === "available") { g.left++; g.id = d.id; g.status = "available"; } else if (g.status !== "available" && d.status === "reserved") g.status = "reserved"; }
    }
    const rows = await Promise.all([...groups.values()].map(async (d: any) => {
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
    const { data } = await svc.from("discounts").update({ status: "revoked" }).eq("id", id).eq("status", "available").select("id, batch").maybeSingle();
    if (data?.batch) await svc.from("discounts").update({ status: "revoked" }).eq("batch", data.batch).eq("status", "available");   // the subjects not used yet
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
  const price = request.original_amount ?? request.amount;
  await svc.rpc("claim_email_discounts", { p_user: uid });
  const cols = "id, kind, amount, plans, batch";
  let amount = -1;
  for (let round = 0; round < 4 && amount < 0; round++) {
    const mine = await svc.from("discounts").select(cols).eq("request_id", request.id).eq("status", "reserved").order("created_at");
    const free = await svc.from("discounts").select(cols).eq("user_id", uid).eq("status", "available").order("created_at");
    if (mine.error || free.error) throw new Error("discounts_read");   // never quietly charge the full price
    const pick = pickDiscounts(price, request.plan ?? "term", mine.data ?? [], free.data ?? []);
    const have = new Set((mine.data ?? []).map((d: any) => d.id));
    let all = true;
    for (const id of pick.use.filter((x) => !have.has(x))) {
      const { data: got } = await svc.from("discounts").update({ status: "reserved", request_id: request.id })
        .eq("id", id).eq("status", "available").select("id").maybeSingle();
      if (!got) all = false;   // another request took it first: look again
    }
    if (!all) continue;
    const extra = [...have].filter((id) => !pick.use.includes(id as string));
    if (extra.length) await svc.from("discounts").update({ status: "available", request_id: null }).in("id", extra).eq("request_id", request.id).eq("status", "reserved");
    amount = pick.amount;
  }
  if (amount < 0) throw new Error("discounts_busy");
  if (amount === request.amount) return { request, free: false };
  if (amount > 0) {
    const { data } = await svc.from("payment_requests").update({ amount, checkout_url: null }).eq("id", request.id).eq("status", "pending").select("*").single();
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
