import { askClaude, fromClaude } from "./claude.ts";
import { isTrial, record } from "./usage.ts";

// One place that talks to the AI providers. Groq is the main provider; when every Groq model fails
// (rate limit, outage, timeout) the same request goes to the backup providers that have keys set:
//   CF_ACCOUNT_ID + CF_AI_TOKEN          -> Cloudflare Workers AI, models CF_AI_MODEL / CF_VISION_MODEL
//   GEMINI_API_KEY                      -> Google Gemini (OpenAI-compatible endpoint), models GEMINI_MODEL
//   REQUESTY_API_KEY                    -> Requesty free models, REQUESTY_MODELS
//   OPENROUTER_API_KEY                  -> OpenRouter free models, OPENROUTER_MODELS
//   MISTRAL_API_KEY                     -> Mistral, MISTRAL_MODELS
// Order: providers that do not train on the data come first. The free tiers of Google, Requesty, OpenRouter's hosts and Mistral may
// use requests to improve their models (the privacy page says so).
// The paid model goes before all of them: ANTHROPIC_API_KEY makes it available to the quality tests only, and students get it
// when PAID_MODEL_ON is "1". Removing PAID_MODEL_ON puts everything back on the free models. Anthropic does not train on API data.
// A backup with no key is skipped, so nothing changes until a key is added in Supabase secrets.

/** "judge" = the evals' reviewer: NVIDIA first when it has a key, then the text models. */
export type Kind = "text" | "vision" | "judge";

type Target = { provider: string; url: string; key: string; model: string; extra?: Record<string, unknown> };

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

const REQUESTY_URL = "https://router.requesty.ai/v1/chat/completions";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// NVIDIA's free API is for testing and evaluation, not production, and it may keep prompts: evals only, never student traffic.
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";
/** With this many providers a chain of timeouts could outlive the function: after this long, stop and answer with an error. */
const BUDGET_MS = 100_000;

export const paidModel = () => ({ key: !!Deno.env.get("ANTHROPIC_API_KEY"), on: !!Deno.env.get("ANTHROPIC_API_KEY") && Deno.env.get("PAID_MODEL_ON") === "1" });

const list = (v: string | undefined, d: string) => (v ?? d).split(",").map((s) => s.trim()).filter(Boolean);

export function targets(kind: Kind): Target[] {
  const env = (k: string) => Deno.env.get(k) ?? "";
  const out: Target[] = [];
  // The judge stays on other models, so the paid model never marks its own answers.
  if (kind !== "judge" && (paidModel().on || (isTrial() && paidModel().key))) {
    for (const model of list(Deno.env.get("PAID_MODELS"), "claude-haiku-5-5")) out.push({ provider: "claude", url: "", key: env("ANTHROPIC_API_KEY"), model });
    if (isTrial()) return out;   // no backups in a trial: their answers would be counted as the paid model's
  }
  const nvidia = env("NVIDIA_API_KEY");
  if (kind === "judge" && nvidia) {
    // It reasons before it answers, so the reply needs more room than the caller's max_tokens.
    for (const model of list(Deno.env.get("NVIDIA_MODELS"), "nvidia/nemotron-3-super-120b-a12b")) out.push({ provider: "nvidia", url: NVIDIA_URL, key: nvidia, model, extra: { max_tokens: 6000 } });
  }

  const groq = env("GROQ_API_KEY");
  const groqModels = kind === "vision"
    ? list(Deno.env.get("VISION_MODELS"), "qwen/qwen3.8-27b")
    : list(Deno.env.get("LLM_MODELS"), "openai/gpt-oss-120b,openai/gpt-oss-20b");
  if (groq) for (const model of groqModels) out.push({ provider: "groq", url: GROQ_URL, key: groq, model });

  const cfAccount = env("CF_ACCOUNT_ID"), cfToken = env("CF_AI_TOKEN");
  if (cfAccount && cfToken) {
    const models = kind === "vision"
      ? list(Deno.env.get("CF_VISION_MODEL"), "@cf/meta/llama-4-scout-17b-16e-instruct")
      : list(Deno.env.get("CF_AI_MODEL"), "@cf/openai/gpt-oss-120b,@cf/google/gemma-4-26b-a4b-it");
    for (const model of models) {
      out.push({ provider: "cloudflare", url: `https://api.cloudflare.com/client/v4/accounts/${cfAccount}/ai/v1/chat/completions`, key: cfToken, model });
    }
  }

  const gemini = env("GEMINI_API_KEY");
  if (gemini) {
    for (const model of list(Deno.env.get("GEMINI_MODEL"), "gemini-3.8-flash,gemini-3.5-flash-lite")) {
      // Gemini "thinks" by default and that eats max_tokens; keep it short so the answer fits.
      out.push({ provider: "gemini", url: GEMINI_URL, key: gemini, model, extra: { reasoning_effort: "low" } });
    }
  }

  // Same model as OpenRouter's, but a separate daily allowance. List only free models here: others are billed.
  const requesty = env("REQUESTY_API_KEY");
  if (requesty) {
    for (const model of list(Deno.env.get("REQUESTY_MODELS"), "google/gemma-4-31b-it")) out.push({ provider: "requesty", url: REQUESTY_URL, key: requesty, model });
  }

  const openrouter = env("OPENROUTER_API_KEY");
  if (openrouter) {
    for (const model of list(Deno.env.get("OPENROUTER_MODELS"), "google/gemma-4-31b-it:free")) out.push({ provider: "openrouter", url: OPENROUTER_URL, key: openrouter, model });
  }

  const mistral = env("MISTRAL_API_KEY");
  if (mistral) {
    for (const model of list(Deno.env.get("MISTRAL_MODELS"), "mistral-small-latest")) out.push({ provider: "mistral", url: MISTRAL_URL, key: mistral, model });
  }
  // The small model is the last resort. In the lesson test of 1 Jan 2027 it explained code in 5 of 10 lessons and once obeyed
  // a line planted in the lecture; the backups after it did neither. Kept at the end so a busy hour still gets an answer.
  const small = (t: Target) => /gpt-oss-20b/.test(t.model);
  return [...out.filter((t) => !small(t)), ...out.filter(small)];
}

export type ChatOk = { msg: any; model: string; provider: string; usage: unknown };
export type ChatFail = { error: "rate_limited" | "upstream" };

/**
 * Sends an OpenAI-style chat body (messages, max_tokens, tools, response_format...) to each target in turn
 * and returns the first message that came back. `accept` can reject a reply (e.g. invalid JSON) so the next
 * target is tried. Fails with "rate_limited" only when every target that answered said 429.
 */
export async function chat(
  body: Record<string, unknown>,
  opts: { kind?: Kind; effort?: "low"; timeoutMs?: number; tag?: string; accept?: (msg: any) => boolean; skip?: RegExp } = {},
): Promise<ChatOk | ChatFail> {
  const all = targets(opts.kind ?? "text").filter((t) => !opts.skip?.test(t.model));   // `skip`: models that failed this task's quality test
  let limited = 0, failed = 0;
  const started = Date.now();
  // gpt-oss thinks before it writes, and that counts against max_tokens: on a long task it can use them all and answer
  // with nothing (Groq reports it as json_validate_failed). Then ask the same model once more with less thinking.
  const less = new Set<Target>();
  for (let n = 0; n < all.length; n++) {
    const t = all[n], thinks = t.provider === "groq" && t.model.includes("gpt-oss");
    const low = thinks && (opts.effort === "low" || less.has(t));
    if (Date.now() - started > BUDGET_MS) { failed++; console.error("llm_budget", opts.tag ?? ""); break; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 45_000);
    try {
      const payload: Record<string, unknown> = { ...body, ...t.extra, model: t.model, ...(low ? { reasoning_effort: "low" } : {}) };
      if (t.provider !== "groq") delete payload.response_format; // not every backup supports JSON mode; prompts already ask for JSON
      const claude = t.provider === "claude";
      const res = claude ? await askClaude(t.key, t.model, body, opts.effort, ctrl.signal) : await fetch(t.url, {
        method: "POST", signal: ctrl.signal,
        headers: { "Authorization": `Bearer ${t.key}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 429 || res.status === 529) { limited++; console.warn("llm_429", opts.tag ?? "", t.provider, t.model); continue; }
      if (!res.ok) {
        const why = await res.text();
        console.error("llm_http", opts.tag ?? "", t.provider, t.model, res.status, why.slice(0, 300));
        if (thinks && !low && why.includes("json_validate_failed")) { less.add(t); n--; continue; }
        failed++;
        continue;
      }
      const data = claude ? fromClaude(await res.json(), t.model) : await res.json();
      record(t.provider, t.model, data?.usage);   // paid for even when the reply below is rejected
      const msg = data?.choices?.[0]?.message;
      if (!msg || (opts.accept && !opts.accept(msg))) { failed++; console.warn("llm_reject", opts.tag ?? "", t.provider, t.model); continue; }
      if (t.provider !== "groq" && !claude) console.log(JSON.stringify({ event: "llm_fallback", tag: opts.tag ?? "", provider: t.provider, model: t.model }));
      return { msg, model: t.provider === "groq" ? t.model : `${t.provider}:${t.model}`, provider: t.provider, usage: data.usage };
    } catch (e) {
      failed++;
      console.error("llm_err", opts.tag ?? "", t.provider, t.model, (e as Error).name);
    } finally {
      clearTimeout(timer);
    }
  }
  return { error: limited > 0 && failed === 0 ? "rate_limited" : "upstream" };
}

/** Parses a model's JSON reply even when it is wrapped in ``` fences or has text around it. */
export function parseJson(text: unknown): any {
  const s = String(text ?? "").replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "").trim();
  try { return JSON.parse(s); } catch { /* fall through */ }
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
  throw new Error("invalid json");
}

export function isJsonReply(msg: any): boolean {
  try { const v = parseJson(msg?.content); return v !== null && typeof v === "object"; } catch { return false; }
}
