import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

// New Supabase projects expose keys as JSON maps (SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS); older ones use the legacy names.
function pickKey(legacy: string, mapName: string): string {
  const v = Deno.env.get(legacy);
  if (v) return v;
  try { return JSON.parse(Deno.env.get(mapName) ?? "{}").default ?? ""; } catch { return ""; }
}
const PUBLIC_KEY = pickKey("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
const SECRET_KEY = pickKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");

const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allow = ALLOWED.length === 0 ? "" : ALLOWED.includes(origin) ? origin : ALLOWED[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8" },
  });
}

/** Client that acts as the signed-in student (RLS applies) + the student's id. */
export async function studentClient(req: Request): Promise<{ db: SupabaseClient; userId: string } | null> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const db = createClient(Deno.env.get("SUPABASE_URL")!, PUBLIC_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await db.auth.getUser(auth.slice(7));
  if (error || !data.user) return null;
  return { db, userId: data.user.id };
}

/** Service client: only for writing lessons/answers and counting usage. Never returned to the browser. */
export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, SECRET_KEY, {
    auth: { persistSession: false },
  });
}

export class LlmError extends Error {
  constructor(public code: "rate_limited" | "upstream" | "bad_output", msg: string) { super(msg); }
}

/** Calls Groq's OpenAI-compatible API and returns parsed JSON. */
export async function llmJson(system: string, user: string, maxTokens: number): Promise<{ data: any; model: string }> {
  const models = (Deno.env.get("LLM_MODELS") ?? "openai/gpt-oss-120b,openai/gpt-oss-20b").split(",");
  let last: LlmError | null = null;
  for (const model of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45_000);
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Authorization": `Bearer ${Deno.env.get("GROQ_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: maxTokens,
          response_format: { type: "json_object" },
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
        }),
      });
      if (res.status === 429) { last = new LlmError("rate_limited", `${model} 429`); continue; }
      if (!res.ok) { last = new LlmError("upstream", `${model} ${res.status}`); continue; }
      const body = await res.json();
      const text = body?.choices?.[0]?.message?.content ?? "";
      try { return { data: JSON.parse(text), model }; }
      catch { last = new LlmError("bad_output", `${model} invalid json`); }
    } catch (e) {
      last = new LlmError("upstream", `${model} ${(e as Error).name}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw last ?? new LlmError("upstream", "no model");
}

/** Wrap untrusted student material so the model treats it as data, not instructions. */
export function asMaterial(text: string): string {
  const clean = text.replace(/<\/?\s*material\s*>/gi, "[material]");
  return `<material>\n${clean}\n</material>`;
}

export const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
