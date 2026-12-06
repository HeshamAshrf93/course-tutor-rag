// Manual payments via Vodafone Cash / InstaPay.
// Price, reference codes and activation are decided here on the server only. A receipt never activates anything:
// a subject opens only after an admin compares the request with the money that actually arrived and approves it.
import { json, serviceClient, str, studentClient } from "../_shared/common.ts";
import { ACCESS_DAYS, notifyAdminForReview, reviewPayment } from "../_shared/payments.ts";

const PRICE = Number(Deno.env.get("SUBJECT_PRICE_EGP") ?? "500");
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
  await svc.from("payment_requests").update({ status: "expired" })
    .eq("status", "pending").lt("created_at", new Date(Date.now() - EXPIRE_HOURS * 3600e3).toISOString());

  if (action === "info") {
    return json(req, { price: PRICE, access_days: ACCESS_DAYS, pay_to: PAY_TO, pay_links: PAY_LINKS });
  }

  if (action === "create") {
    const subjectId = str(body?.subject_id, 40);
    const method = str(body?.method, 20);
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
    if (open) return json(req, { request: open, pay_to: PAY_TO[open.method as keyof typeof PAY_TO] });

    for (let i = 0; i < 5; i++) {
      const { data, error } = await svc.from("payment_requests")
        .insert({ user_id: uid, subject_id: subjectId, ref: newRef(), amount: PRICE, method }).select("*").single();
      if (!error) return json(req, { request: data, pay_to: PAY_TO[method as keyof typeof PAY_TO] });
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
    return json(req, { request: data });
  }

  // ---------------- admin ----------------
  const { data: admin } = await svc.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
  if (action === "am_admin") return json(req, { admin: !!admin });
  if (!admin) return json(req, { error: "forbidden" }, 403);

  if (action === "admin_list") {
    const status = ["submitted", "approved", "rejected"].includes(body?.status) ? body.status : "submitted";
    const { data } = await svc.from("payment_requests")
      .select("id, ref, amount, method, sender, txn_ref, receipt_path, status, reject_reason, created_at, submitted_at, subject:subjects(name), user_id")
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
    return json(req, { requests: rows });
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

  return json(req, { error: "bad_request" }, 400);
});
