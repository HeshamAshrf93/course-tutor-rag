import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";
import { chat, isJsonReply, parseJson } from "./llm.ts";
import { setUser } from "./usage.ts";

export { serve } from "./usage.ts";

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
  setUser(data.user.id);
  return { db, userId: data.user.id };
}

/** Service client: only for writing lessons/answers and counting usage. Never returned to the browser. */
export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, SECRET_KEY, {
    auth: { persistSession: false },
  });
}

/** Takes one use of `kind` from the student. null = allowed, otherwise the error to show (daily_limit | month_limit | trial_limit). */
export async function overLimit(svc: SupabaseClient, user: string, kind: "lesson" | "question" | "extra" | "vision", daily: number): Promise<string | null> {
  const { data, error } = await svc.rpc("use_quota", { p_user: user, p_kind: kind, p_daily: daily });
  if (error?.code === "PGRST202") {   // the functions went live a moment before the migration: keep the old daily limit
    const { data: ok } = await svc.rpc("bump_usage", { p_user: user, p_kind: kind === "extra" ? "lesson" : kind, p_limit: daily });
    return ok ? null : "daily_limit";
  }
  if (error) { console.error("use_quota", error.message); return "upstream"; }
  return data === "ok" ? null : data;
}
/** Our side failed after the use was taken: give it back. */
export const giveBack = (svc: SupabaseClient, user: string, kind: string) => svc.rpc("refund_quota", { p_user: user, p_kind: kind }).then(() => {}, () => {});

export class LlmError extends Error {
  constructor(public code: "rate_limited" | "upstream" | "bad_output", msg: string) { super(msg); }
}

/** Calls the AI (Groq first, then any backup provider with a key) and returns parsed JSON. */
export async function llmJson(system: string, user: string, maxTokens: number, kind: "text" | "judge" = "text", effort?: "low", skip?: RegExp): Promise<{ data: any; model: string }> {
  const r = await chat({
    temperature: 0.3,
    max_tokens: maxTokens,
    response_format: { type: "json_object" },
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  }, { kind, effort, skip, tag: "json", accept: isJsonReply });
  if ("error" in r) throw new LlmError(r.error, r.error);
  return { data: parseJson(r.msg.content), model: r.model };
}

/** Wrap untrusted student material so the model treats it as data, not instructions. */
export function asMaterial(text: string): string {
  const clean = text.replace(/<\/?\s*material\s*>/gi, "[material]");
  return `<material>\n${clean}\n</material>`;
}

export const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
