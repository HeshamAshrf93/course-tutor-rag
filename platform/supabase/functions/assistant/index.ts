// Admin assistant: the admin asks in Egyptian Arabic ("اعمل خصم 100 جنيه لـ x@gmail.com", "كام طالب دفع الأسبوع ده؟").
// It reads data with tools, but never changes anything itself: every change comes back as a proposal that the admin
// confirms with a button, and the page then calls the normal admin endpoint with the admin's own session.
import { json, serviceClient, str, studentClient, serve } from "../_shared/common.ts";
import { runAssistant } from "../_shared/assistant_core.ts";

serve("assistant", async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const me = await studentClient(req);
  if (!me) return json(req, { error: "unauthorized" }, 401);
  const svc = serviceClient();
  const { data: admin } = await svc.from("admins").select("user_id").eq("user_id", me.userId).maybeSingle();
  if (!admin) return json(req, { error: "forbidden" }, 403);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }
  const history = (Array.isArray(body?.messages) ? body.messages : []).slice(-12)
    .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string")
    .map((m: any) => ({ role: m.role, content: str(m.content, 2000) }));
  if (!history.length || history[history.length - 1].role !== "user") return json(req, { error: "bad_request" }, 400);

  const readTool = async (name: string, a: any) => {
    if (name === "get_stats") {
      const { data } = await me.db.rpc("admin_overview", { p_days: Math.min(365, Math.max(1, Number(a?.days) || 30)) });
      return data ?? { error: "no_data" };
    }
    if (name === "find_student") {
      const { data: id } = await svc.rpc("user_id_by_email", { p_email: str(a?.email, 200) });
      if (!id) {
        const { data: waiting } = await svc.from("discounts").select("kind, amount, status, note").is("user_id", null).eq("email", str(a?.email, 200).toLowerCase()).limit(30);
        return { found: false, note: "Not signed up yet. Discounts can still be given to this email; they apply when the student signs up.", discounts_waiting_signup: waiting ?? [] };
      }
      const [{ data: p }, { data: subs }, { data: ds }] = await Promise.all([
        svc.from("profiles").select("full_name, university, faculty, study_year, created_at").eq("id", id).maybeSingle(),
        svc.from("subjects").select("name, paid_until, created_at").eq("user_id", id).limit(30),
        svc.from("discounts").select("kind, amount, status, note").eq("user_id", id).limit(30),
      ]);
      return { found: true, profile: p, subjects: subs, discounts: ds };
    }
    if (name === "list_pending_payments") {
      const { data } = await svc.from("payment_requests").select("id, ref, amount, method, sender, txn_ref, submitted_at, user_id").eq("status", "submitted").order("submitted_at").limit(20);
      return data ?? [];
    }
    if (name === "list_share_claims") {
      const { data } = await svc.from("share_claims").select("id, post_url, created_at, user_id").eq("status", "pending").order("created_at").limit(20);
      return data ?? [];
    }
    if (name === "list_fraud_flags") {
      const since = new Date(Date.now() - Math.min(90, Math.max(1, Number(a?.days) || 14)) * 86_400_000).toISOString();
      const { data } = await svc.from("fraud_checks").select("kind, target_id, score, level, reasons, created_at")
        .in("level", ["medium", "high"]).gte("created_at", since).order("score", { ascending: false }).limit(15);
      return (data ?? []).map((f: any) => ({ ...f, reasons: (f.reasons ?? []).slice(0, 3).map((r: any) => r.detail) }));
    }
    return { error: "unknown tool" };
  };
  const r = await runAssistant(history, readTool);
  if ("error" in r) return json(req, { error: r.error }, 502);
  return json(req, { reply: r.reply, proposals: r.proposals });
});
