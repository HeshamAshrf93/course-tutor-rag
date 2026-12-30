// EasyKash Direct Pay. The student pays on EasyKash's own page, so card details never reach us.
//   EASYKASH_API_KEY      Integration Settings → API key
//   EASYKASH_HMAC_SECRET  Integration Settings → HMAC secret (signs the callback)
// Without both, online payment is not offered and manual transfer works as before.
const API = "https://back.easykash.net/api";
const KEY = () => Deno.env.get("EASYKASH_API_KEY") ?? "";
const SECRET = () => Deno.env.get("EASYKASH_HMAC_SECRET") ?? "";
export const easykashOn = () => !!KEY() && !!SECRET();

async function post(path: string, body: unknown): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    method: "POST", signal: AbortSignal.timeout(20_000),
    headers: { authorization: KEY(), "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`easykash ${res.status} ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

/** Opens a payment page for one request and returns its address. */
export async function checkout(o: { ref: string; amount: number; name: string; email: string; mobile: string; back: string }): Promise<string> {
  const r = await post("/directpayv1/pay", { amount: o.amount, currency: "EGP", cashExpiry: 24, name: o.name, email: o.email, mobile: o.mobile, redirectUrl: o.back, customerReference: o.ref });
  const url = String(r?.redirectUrl ?? "");
  const host = (() => { try { const u = new URL(url); return u.protocol === "https:" ? u.hostname : ""; } catch { return ""; } })();
  if (host !== "easykash.net" && !host.endsWith(".easykash.net")) throw new Error("easykash bad redirect");
  return url;
}

/** "1,234.50" → 1234.5. NaN when it can't be read. */
export const money = (v: unknown) => { const s = String(v ?? "").replaceAll(",", "").trim(); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN; };

/** Asks EasyKash about a payment, for when its callback was late or missed. null = no answer. */
export async function inquire(ref: string): Promise<{ status: string; amount: number; txn: string; mobile: string } | null> {
  try {
    const r = await post("/cash-api/inquire", { customerReference: ref });
    return { status: String(r?.status ?? "").toUpperCase(), amount: money(r?.Amount), txn: String(r?.easykashRef ?? ""), mobile: String(r?.BuyerMobile ?? "") };
  } catch (e) { console.error("easykash_inquire", (e as Error).message); return null; }
}

const SIGNED = ["ProductCode", "Amount", "ProductType", "PaymentMethod", "status", "easykashRef", "customerReference"];
export async function signature(b: Record<string, unknown>, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(SIGNED.map((k) => String(b[k] ?? "")).join("")));
  return [...new Uint8Array(mac)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/** True only for a callback signed with our secret. */
export async function verified(b: Record<string, unknown>, secret = SECRET()): Promise<boolean> {
  const got = String(b?.signatureHash ?? "").toLowerCase();
  if (!secret || got.length !== 128) return false;
  const want = await signature(b, secret);
  let d = 0;
  for (let i = 0; i < 128; i++) d |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return d === 0;
}
