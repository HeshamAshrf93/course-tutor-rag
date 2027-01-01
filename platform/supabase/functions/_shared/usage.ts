// Records what every AI call costs and which student it was for, without passing the student through every function.
// serve() opens a store for each request; studentClient() names the student; llm.ts reports each reply it paid for.
import { AsyncLocalStorage } from "node:async_hooks";

type Row = { user_id: string | null; fn: string; provider: string; model: string; tokens_in: number; tokens_out: number; usd: number };
type Store = { fn: string; user: string | null; trial?: boolean };
const store = new AsyncLocalStorage<Store>();

/** List price in USD per million tokens [in, out]. A provider we only use on a free plan is not listed and costs 0. */
export const PRICES: Record<string, [number, number]> = {
  "groq:openai/gpt-oss-120b": [0.33, 0.71],
  "groq:openai/gpt-oss-20b": [0.17, 0.36],
  "groq:qwen/qwen3.8-27b": [0.80, 4.00],
};
export function costOf(provider: string, model: string, tokensIn: number, tokensOut: number): number {
  const p = PRICES[`${provider}:${model}`];
  return p ? (tokensIn * p[0] + tokensOut * p[1]) / 1e6 : 0;
}

/** This request is a quality test of the paid model. Only the evals set it. */
export const setTrial = () => { const s = store.getStore(); if (s) s.trial = true; };
export const isTrial = () => store.getStore()?.trial === true;

export const setUser = (id: string) => { const s = store.getStore(); if (s) s.user = id; };

function secretKey(): string {
  const v = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (v) return v;
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? ""; } catch { return ""; }
}

/** Never throws and never delays the student: a lost row is better than a failed lesson. */
// deno-lint-ignore no-explicit-any
export function record(provider: string, model: string, usage: any) {
  const url = Deno.env.get("SUPABASE_URL"), key = secretKey(), s = store.getStore();
  const tokens_in = Math.round(Number(usage?.prompt_tokens) || 0), tokens_out = Math.round(Number(usage?.completion_tokens) || 0);
  if (!url || !key || !s || !(tokens_in || tokens_out)) return;
  const row: Row = { user_id: s.user, fn: s.fn, provider, model, tokens_in, tokens_out, usd: Number((typeof usage?.usd === "number" ? usage.usd : costOf(provider, model, tokens_in, tokens_out)).toFixed(8)) };
  const job = fetch(`${url}/rest/v1/ai_usage`, {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }), "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(row),
  }).then(async (r) => { if (!r.ok) console.error("usage_row", r.status, (await r.text()).slice(0, 200)); else await r.body?.cancel(); })
    .catch((e) => console.error("usage_row", (e as Error).name));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(job);
}

export function serve(fn: string, handler: (req: Request) => Response | Promise<Response>) {
  Deno.serve((req) => store.run({ fn, user: null }, () => handler(req)));
}
