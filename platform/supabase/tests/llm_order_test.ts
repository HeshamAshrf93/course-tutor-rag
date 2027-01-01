// From platform/: deno test --no-lock --allow-env supabase/tests/llm_order_test.ts
import { targets } from "../functions/_shared/llm.ts";
Deno.test("the small model is asked last, and is still there when it is the only backup", () => {
  Deno.env.set("GROQ_API_KEY", "x"); Deno.env.delete("GEMINI_API_KEY");
  const alone = targets("text").map((t) => t.model);
  Deno.env.set("GEMINI_API_KEY", "x");
  const all = targets("text").map((t) => t.model); Deno.env.delete("GEMINI_API_KEY");
  if (alone.join() !== "openai/gpt-oss-120b,openai/gpt-oss-20b") throw new Error(alone.join());
  if (!all[0].includes("120b") || !all.at(-1)!.includes("oss-20b") || !all.some((m) => m.startsWith("gemini"))) throw new Error(all.join());
});
