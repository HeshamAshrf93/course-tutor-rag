// From platform/: deno test --no-lock --allow-env supabase/tests/check_core_test.ts
import { type Check, verifyCheck } from "../functions/_shared/check_core.ts";
import { addDetail } from "../functions/_shared/lesson_core.ts";
const eq = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const wrong: Check = { question: "I = ?", options: ["2 A", "3 A"], answer_index: 1, explain: "" };
const fixed = { question: "Req = ?", options: ["6 ohm", "8 ohm"], answer_index: 0, explain: "" };
/** Answers each call from a list, and keeps what it was asked. */
const fake = (...replies: any[]) => { const seen: string[] = []; return { seen, ask: (_s: string, u: string) => { seen.push(u); const r = replies.shift(); return r instanceof Error ? Promise.reject(r) : Promise.resolve(r); } }; };

Deno.test("agreement keeps the question, and the solver never sees the marked answer", async () => {
  const f = fake({ answer_index: 1 });
  eq(await verifyCheck(wrong, "m", f.ask), { check: wrong, status: "agreed" });
  if (/answer_index|explain/.test(f.seen[0])) throw new Error("the key was shown");
});
Deno.test("a disputed question is rewritten and solved again", async () => eq(await verifyCheck(wrong, "m", fake({ answer_index: 0 }, fixed, { answer_index: 0 }).ask), { check: fixed, status: "rewritten" }));
Deno.test("still disputed, badly rewritten, or the rewrite failed: no question", async () => {
  for (const rest of [[fixed, { answer_index: -1 }], [{ question: "x" }], [new Error("busy")]]) eq(await verifyCheck(wrong, "m", fake({ answer_index: -1 }, ...rest).ask), { check: null, status: "dropped" });
});
Deno.test("reviewer unreachable, unclear or slow: the question stays", async () => {
  eq((await verifyCheck(wrong, "m", fake(new Error("busy")).ask)).status, "unchecked");
  eq((await verifyCheck(wrong, "m", fake({}).ask)).status, "unchecked");
  eq((await verifyCheck(wrong, "m", () => new Promise(() => {}), 20)).status, "unchecked");
  eq(await verifyCheck(null, "m", fake().ask), { check: null, status: "none" });
});
Deno.test("addDetail: asks again for missing English, and carries the verified question", async () => {
  Deno.env.set("GROQ_API_KEY", "x");
  const real = globalThis.fetch, material = "The same current flows through all of them. Voltage is measured in volts always.";
  let details = 0;
  try {
    globalThis.fetch = (_u: any, init: any) => {
      const sys = JSON.parse(init.body).messages[0].content;
      const out = sys.startsWith("You solve") ? { answer_index: 0 } : ++details === 1 ? { steps: [{ n: 0, example: "مثال" }], glossary: [] }
        : { steps: [{ n: 0, en: "The same current flows through all of them.", en_meaning: "نفس التيار" }, { n: 1, en: "Not in the lecture at all.", en_meaning: "س" }], glossary: [] };
      return Promise.resolve(Response.json({ choices: [{ message: { content: JSON.stringify(out) } }] }));
    };
    const step = { say: "شرح", board: { heading: "ع", points: [], code: null } };
    const l = await addDetail({ steps: [step, step], check: fixed }, material);
    eq([l.steps[0].en?.text, l.steps[1].en, l.check_status, l.check, l.v, details], ["The same current flows through all of them.", null, "agreed", fixed, 5, 2]);
  } finally { globalThis.fetch = real; }
});
