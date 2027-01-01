// From platform/: deno test --no-check --no-lock --allow-env supabase/tests/claude_test.ts
import { fromClaude, toClaude } from "../functions/_shared/claude.ts";
import { chat, targets } from "../functions/_shared/llm.ts";
const eq = (a: unknown, b: unknown, m = "") => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
Deno.test("request: cached system, picture, tools and their results", () => {
  const r: any = toClaude({ temperature: 0.2, max_tokens: 1000, response_format: {}, tools: [{ type: "function", function: { name: "a", description: "d", parameters: { type: "object" } } }], messages: [
    { role: "system", content: "S" }, { role: "user", content: [{ type: "text", text: "x" }, { type: "image_url", image_url: { url: "data:image/jpeg;base64,AA" } }] },
    { role: "assistant", content: "", tool_calls: [{ id: "1", function: { name: "a", arguments: '{"k":1}' } }, { id: "2", function: { name: "a", arguments: "bad" } }] },
    { role: "tool", tool_call_id: "1", content: "r1" }, { role: "tool", tool_call_id: "2", content: "r2" }] }, "m");
  eq(r.system[0].cache_control, { type: "ephemeral" }); eq("temperature" in r || "response_format" in r, false);
  eq(r.messages.map((m: any) => m.role), ["user", "assistant", "user"]); eq(r.messages[0].content[1].source, { type: "base64", media_type: "image/jpeg", data: "AA" });
  eq(r.messages[1].content.map((c: any) => c.input), [{ k: 1 }, {}]); eq(r.messages[2].content.length, 2); eq(r.tools[0].input_schema, { type: "object" });
  eq(r.max_tokens, 5000); eq((toClaude({ messages: [] }, "m", "low") as any).thinking, { type: "disabled" });
});
Deno.test("reply: text after thinking, cost with cache, cut and refused replies are dropped", () => {
  const u = { input_tokens: 1000, output_tokens: 1000, cache_read_input_tokens: 10000, cache_creation_input_tokens: 0 };
  const r: any = fromClaude({ stop_reason: "end_turn", content: [{ type: "thinking" }, { type: "text", text: "ok" }], usage: u }, "claude-haiku-5-5");
  eq(r.choices[0].message.content, "ok"); eq(r.usage.prompt_tokens, 11000); eq(Math.abs(r.usage.usd - 0.0007) < 1e-9, true, "usd " + r.usage.usd);
  for (const stop_reason of ["max_tokens", "refusal"]) eq(fromClaude({ stop_reason, content: [{ type: "text", text: "half" }], usage: u }, "claude-haiku-5-5").choices.length, 0, stop_reason);
});
Deno.test("students get it only when switched on, it never judges, and a failure falls back to the free models", async () => {
  Deno.env.set("GROQ_API_KEY", "x"); Deno.env.set("ANTHROPIC_API_KEY", "k");
  eq(targets("text").some((t) => t.provider === "claude"), false, "key alone");
  Deno.env.set("PAID_MODEL_ON", "1");
  eq(targets("text")[0].provider, "claude"); eq(targets("judge").some((t) => t.provider === "claude"), false, "judge");
  const real = globalThis.fetch;
  try {
    globalThis.fetch = (u: any) => Promise.resolve(String(u).includes("anthropic") ? new Response("low credit", { status: 400 }) : Response.json({ choices: [{ message: { content: "free" } }] }));
    eq(((await chat({ messages: [{ role: "user", content: "x" }] })) as any).msg.content, "free");
  } finally { globalThis.fetch = real; Deno.env.delete("PAID_MODEL_ON"); Deno.env.delete("ANTHROPIC_API_KEY"); }
});
