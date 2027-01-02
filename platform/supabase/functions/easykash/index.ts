// EasyKash calls this after a payment. Nothing here trusts the caller: only a body signed with our secret counts, the amount is
// compared with what the server asked for, and the same payment twice changes nothing.
import { serviceClient } from "../_shared/common.ts";
import { easykashOn, money, verified } from "../_shared/easykash.ts";
import { settleOnline } from "../_shared/payments.ts";

const say = (text: string, status = 200) => new Response(text, { status });

Deno.serve(async (req) => {
  if (req.method !== "POST") return say("method", 405);
  if (!easykashOn()) return say("off", 503);
  let b: any;
  try { b = await req.json(); } catch { return say("bad_request", 400); }
  if (!b || typeof b !== "object" || !(await verified(b))) { console.warn("easykash_bad_signature"); return say("forbidden", 401); }
  if (String(b.status).toUpperCase() !== "PAID") return say("ignored");
  try {
    const r = await settleOnline(serviceClient(), String(b.customerReference ?? ""), { amount: money(b.Amount), txn: String(b.easykashRef ?? ""), sender: String(b.BuyerMobile ?? b.PaymentMethod ?? "") });
    return say(r);
  } catch (e) {
    console.error("easykash_settle", (e as Error).message);
    return say("retry", 500);   // EasyKash sends it again
  }
});
