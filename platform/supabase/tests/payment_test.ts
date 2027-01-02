// Online payment: the signature, reading amounts, and what each confirmed payment does. No network, no database.
//   deno test --no-check --allow-env --allow-net supabase/tests/payment_test.ts
import { money, signature, verified } from "../functions/_shared/easykash.ts";
import { settleOnline } from "../functions/_shared/payments.ts";
import { costOf } from "../functions/_shared/usage.ts";
const eq = (a: unknown, b: unknown, m = "") => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };

/** The few query shapes payments.ts uses, over plain arrays. */
function fake(db: Record<string, any[]>, failOn = "") {
  return { rpc: () => Promise.resolve({ data: null }), from(table: string) {
    let op = "select", patch: any; const tests: ((r: any) => boolean)[] = [];
    const run = () => {
      const rows = db[table] ??= [];
      if (failOn === table && op !== "select") return { data: null, error: { message: "db down" } };
      if (op === "upsert") { const i = rows.findIndex((r) => r.user_id === patch.user_id); if (i < 0) rows.push(patch); else rows[i] = { ...rows[i], ...patch }; return { data: null, error: null }; }
      const hit = rows.filter((r) => tests.every((t) => t(r)));
      if (op === "update") hit.forEach((r) => Object.assign(r, patch));
      return { data: hit.map((r) => ({ ...r })), error: null };
    };
    const q: any = { select: () => q, eq: (k: string, v: any) => (tests.push((r) => r[k] === v), q), in: (k: string, v: any[]) => (tests.push((r) => v.includes(r[k])), q),
      update: (p: any) => (op = "update", patch = p, q), upsert: (p: any) => (op = "upsert", patch = p, q),
      maybeSingle: () => { const r = run(); return Promise.resolve({ data: r.data?.[0] ?? null, error: r.error }); }, single: () => q.maybeSingle(),
      then: (ok: any, no: any) => Promise.resolve(run()).then(ok, no) };
    return q;
  } } as any;
}
const req = (o = {}) => ({ id: "r1", user_id: "u1", subject_id: "s1", ref: "M3-123456", amount: 400, plan: "term", method: "easykash", status: "pending", txn_ref: null, ...o });
const pay = (o = {}) => ({ amount: 400, txn: "EK1", sender: "0100", ...o });

Deno.test("signature: only our secret passes, and any changed field fails", async () => {
  const b: Record<string, unknown> = { ProductCode: "EDV4471", Amount: "400.00", ProductType: "Direct Pay", PaymentMethod: "Cash Through Fawry", status: "PAID", easykashRef: "2911105009", customerReference: "M3-123456-x" };
  b.signatureHash = await signature(b, "secret");
  eq(await verified(b, "secret"), true, "good");
  eq(await verified({ ...b, signatureHash: String(b.signatureHash).toUpperCase() }, "secret"), true, "case");
  for (const k of ["Amount", "status", "customerReference", "easykashRef"]) eq(await verified({ ...b, [k]: "1" }, "secret"), false, k);
  eq(await verified(b, "other"), false, "wrong secret");
  eq(await verified(b, ""), false, "no secret");
  eq(await verified({ ...b, signatureHash: "" }, "secret"), false, "empty");
});
Deno.test("money", () => { eq(money("10,000.00"), 10000); eq(money(400), 400); eq(Number.isNaN(money("abc")), true); eq(Number.isNaN(money("")), true); eq(Number.isNaN(money("-5")), true); });
Deno.test("a full payment opens the term once", async () => {
  const db = { payment_requests: [req()], student_access: [] as any[] };
  eq(await settleOnline(fake(db), "M3-123456-abc", pay()), "opened");
  eq([db.payment_requests[0].status, db.student_access.length, db.student_access[0].plan], ["approved", 1, "term"]);
  const until = db.student_access[0].paid_until;
  eq(await settleOnline(fake(db), "M3-123456-abc", pay()), "already"); eq(db.student_access[0].paid_until, until, "same date");
});
Deno.test("too little, unreadable or unknown money opens nothing", async () => {
  for (const amount of [399, NaN, 0]) { const db = { payment_requests: [req()], student_access: [] as any[] }; eq(await settleOnline(fake(db), "M3-123456", pay({ amount })), "short"); eq([db.payment_requests[0].status, db.student_access.length], ["pending", 0]); }
  const db = { payment_requests: [req()], student_access: [] as any[] };
  eq(await settleOnline(fake(db), "M3-999999", pay()), "unknown"); eq(await settleOnline(fake(db), "garbage", pay()), "unknown"); eq(db.student_access.length, 0);
});
Deno.test("money that arrives after the request expired still counts", async () => {
  const db = { payment_requests: [req({ status: "expired" })], student_access: [] as any[] };
  eq(await settleOnline(fake(db), "M3-123456", pay()), "opened"); eq(db.student_access.length, 1);
});
Deno.test("if opening fails, the request can be tried again", async () => {
  const db = { payment_requests: [req()], student_access: [] as any[] };
  let threw = false; try { await settleOnline(fake(db, "student_access"), "M3-123456", pay()); } catch { threw = true; }
  eq([threw, db.payment_requests[0].status], [true, "submitted"]);
  eq(await settleOnline(fake(db), "M3-123456", pay()), "opened");
});
Deno.test("cost at list price", () => { eq(Math.abs(costOf("groq", "openai/gpt-oss-120b", 1e6, 1e6) - 1.04) < 1e-9, true); eq(costOf("gemini", "x", 1e6, 1e6), 0); });
