// Automatic student emails (Resend). Callers:
//   the daily database job  {action:"run"} with the x-job-key header
//   the admin               status | enable | test | test_campaign (tests go to the admin's own address only)
//                           campaign {on, send_on}: schedule or cancel the start-of-term email
//   mail apps               POST ?u=<token> (one-click unsubscribe, RFC 8058)
import { json, serviceClient, studentClient } from "../_shared/common.ts";
import { buildEmail, type EmailData } from "../_shared/email_core.ts";
import { latestNews } from "../_shared/news.ts";
import { termSettings } from "../_shared/payments.ts";
import { PLANS, termEnd } from "../_shared/plans.ts";

const KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = Deno.env.get("EMAIL_FROM") ?? "Mo3ed <mo3ed@abp-ai.org>";
const REPLY_TO = Deno.env.get("EMAIL_REPLY_TO") ?? "heshamashrf28@gmail.com";
const SITE = Deno.env.get("SITE_URL") ?? "https://mo3ed.abp-ai.org";
const SELF = `${Deno.env.get("SUPABASE_URL")}/functions/v1/emails`;
const TOKEN = /^[0-9a-f]{48}$/;
const BATCH = 80;   // Resend's free plan allows 100 emails a day
const DATE = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
type Campaign = { kind: string; send_on: string; status: "draft" | "scheduled" | "done" };
const prices = { term: PLANS.term.price, bundle3: PLANS.bundle3.price };
/** Calendar day in Cairo, `days` from now, as YYYY-MM-DD. */
const cairoDay = (days = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(Date.now() + days * 86400e3));

function safeEqual(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Sends one email. Returns "" when accepted, or a short reason. */
async function send(to: string, d: Omit<EmailData, "site" | "unsubscribe">, token: string, idem: string): Promise<string> {
  const mail = buildEmail({ ...d, site: SITE, unsubscribe: `${SITE}/#/unsubscribe/${token}` });
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "Idempotency-Key": idem },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, ...mail,
        headers: { "List-Unsubscribe": `<${SELF}?u=${token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
    });
    if (res.ok) return "";
    return `${res.status} ${String((await res.json().catch(() => ({})))?.message ?? "")}`.slice(0, 200);
  } catch (e) { return `network ${(e as Error).name}`; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const svc = serviceClient();

  const u = new URL(req.url).searchParams.get("u");
  if (u !== null) {
    if (TOKEN.test(u)) await svc.rpc("email_unsubscribe", { p_token: u });
    return json(req, { ok: true });
  }

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }
  const { data: row } = await svc.from("app_settings").select("value").eq("key", "emails").maybeSingle();
  const settings = (row?.value ?? {}) as { enabled?: boolean; job_key?: string };

  const { data: crow } = await svc.from("app_settings").select("value").eq("key", "email_campaign").maybeSingle();
  const campaign = (crow?.value ?? null) as Campaign | null;
  const save = (key: string, value: unknown) => svc.from("app_settings").update({ value, updated_at: new Date().toISOString() }).eq("key", key);
  const deliver = async (rows: any[], data: (m: any) => Omit<EmailData, "site" | "unsubscribe">) => {
    let sent = 0;
    for (const m of rows) {
      const why = await send(m.email, data(m), m.token, `mo3ed-${m.log_id}-${cairoDay()}`);
      if (!why) sent++; else console.error("email_failed", m.log_id, why);
      await svc.from("email_log").update({ status: why ? "failed" : "sent", error: why || null }).eq("id", m.log_id);
      await new Promise((ok) => setTimeout(ok, 250));
    }
    return sent;
  };

  if (body?.action === "run") {
    if (!safeEqual(req.headers.get("x-job-key") ?? "", settings.job_key ?? "")) return json(req, { error: "forbidden" }, 403);
    if (!KEY) return json(req, { sent: 0, off: true });
    // The campaign goes first and alone, so nobody gets two emails on the same day.
    if (campaign?.status === "scheduled" && campaign.send_on <= cairoDay()) {
      const { data: rows, error } = await svc.rpc("claim_term_campaign", { p_limit: BATCH });
      if (error) { console.error("campaign_claim_failed", error.message); return json(req, { error: "upstream" }, 502); }
      const paid_until = termEnd(new Date(), await termSettings(svc)).toISOString();
      const list = rows ?? [], sent = await deliver(list, (m) => ({ kind: "term2", name: m.name, started: true, free_until: m.free_until, news: latestNews(cairoDay()), prices, paid_until }));
      // Finished when everyone got it, or after 7 days if an address keeps failing. Then the automatic emails start.
      const late = campaign.send_on <= cairoDay(-7);
      if (late || (list.length < BATCH && sent === list.length)) {
        await save("email_campaign", { ...campaign, status: "done" });
        await save("emails", { ...settings, enabled: true });
      }
      return json(req, { campaign: true, sent, failed: list.length - sent });
    }
    if (!settings.enabled) return json(req, { sent: 0, off: true });
    const { data: due, error } = await svc.rpc("claim_student_emails", { p_limit: BATCH });
    if (error) { console.error("claim_failed", error.message); return json(req, { error: "upstream" }, 502); }
    const sent = await deliver(due ?? [], (m) => m);
    return json(req, { sent, failed: (due ?? []).length - sent });
  }

  const me = await studentClient(req);
  if (!me) return json(req, { error: "unauthorized" }, 401);
  const { data: admin } = await svc.from("admins").select("user_id").eq("user_id", me.userId).maybeSingle();
  if (!admin) return json(req, { error: "forbidden" }, 403);

  if (body?.action === "enable") {
    if (typeof body.on !== "boolean") return json(req, { error: "bad_request" }, 400);
    if (body.on && !KEY) return json(req, { error: "email_not_ready" }, 400);
    const { error } = await svc.from("app_settings").update({ value: { ...settings, enabled: body.on }, updated_at: new Date().toISOString() }).eq("key", "emails");
    if (error) return json(req, { error: "upstream" }, 502);
    settings.enabled = body.on;
  } else if (body?.action === "test") {
    if (!KEY) return json(req, { error: "email_not_ready" }, 400);
    const { data } = await svc.auth.admin.getUserById(me.userId);
    const to = data.user?.email;
    if (!to) return json(req, { error: "bad_request" }, 400);
    for (const d of [{ kind: "start", started: false }, { kind: "trial_ending", started: true }] as const) {
      const why = await send(to, { ...d, name: "هشام" }, "0".repeat(48), crypto.randomUUID());
      if (why) { console.error("test_email_failed", why); return json(req, { error: "email_failed", detail: why }, 502); }
    }
  } else if (body?.action === "test_campaign") {
    if (!KEY) return json(req, { error: "email_not_ready" }, 400);
    const { data } = await svc.auth.admin.getUserById(me.userId);
    if (!data.user?.email) return json(req, { error: "bad_request" }, 400);
    const day = campaign && campaign.send_on > cairoDay() ? campaign.send_on : cairoDay();
    const free_until = new Date(new Date(`${day}T12:00:00Z`).getTime() + 7 * 86400e3).toISOString();
    const paid_until = termEnd(new Date(`${day}T15:00:00Z`), await termSettings(svc)).toISOString();
    const why = await send(data.user.email, { kind: "term2", name: "هشام", started: true, free_until, news: latestNews(cairoDay()), prices, paid_until }, "0".repeat(48), crypto.randomUUID());
    if (why) { console.error("test_email_failed", why); return json(req, { error: "email_failed", detail: why }, 502); }
  } else if (body?.action === "campaign") {
    if (typeof body.on !== "boolean" || !campaign || campaign.status === "done") return json(req, { error: "bad_request" }, 400);
    if (body.on && !KEY) return json(req, { error: "email_not_ready" }, 400);
    const send_on = body.on ? String(body.send_on ?? "") : campaign.send_on;
    if (body.on && (!DATE.test(send_on) || send_on <= cairoDay() || send_on > cairoDay(120))) return json(req, { error: "bad_date" }, 400);
    const next: Campaign = { ...campaign, send_on, status: body.on ? "scheduled" : "draft" };
    const { error } = await save("email_campaign", next);
    if (error) return json(req, { error: "upstream" }, 502);
    Object.assign(campaign, next);
  } else if (body?.action !== "status") return json(req, { error: "bad_request" }, 400);

  const count = async (status: string) => (await svc.from("email_log").select("id", { count: "exact", head: true }).eq("status", status)).count ?? 0;
  const { count: stopped } = await svc.from("email_prefs").select("user_id", { count: "exact", head: true }).not("opted_out_at", "is", null);
  return json(req, { ready: !!KEY, enabled: !!settings.enabled, sent: await count("sent"), failed: await count("failed"), stopped: stopped ?? 0, campaign: campaign && { send_on: campaign.send_on, status: campaign.status } });
});
