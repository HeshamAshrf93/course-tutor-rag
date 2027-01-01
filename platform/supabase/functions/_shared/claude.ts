// Claude (Anthropic) behind the same OpenAI-style shape the rest of the code uses. It talks to the native Messages API because
// the OpenAI-compatible one has no prompt caching, and our long fixed instructions are most of what every request sends.
const URL_ = "https://api.anthropic.com/v1/messages";
/** USD per million tokens: [input, output, cache write, cache read]. Prompts stay far below 100K tokens, where prices change. */
const PRICE: Record<string, [number, number, number, number]> = { "claude-haiku-5-5": [0.10, 0.50, 0.125, 0.01] };

export function toClaude(body: any, model: string, effort?: "low") {
  const system: string[] = [], messages: any[] = [];
  const push = (role: string, content: any[]) => {   // turns must alternate: results of several tools share one user turn
    const last = messages.at(-1);
    if (last?.role === role) last.content.push(...content); else messages.push({ role, content });
  };
  const part = (p: any) => {
    if (p?.type !== "image_url") return { type: "text", text: String(p?.text ?? p ?? "") };
    const m = /^data:(image\/[a-z]+);base64,(.+)$/s.exec(p.image_url?.url ?? "");
    return m ? { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } } : { type: "image", source: { type: "url", url: p.image_url?.url } };
  };
  for (const m of body.messages ?? []) {
    if (m.role === "system") system.push(String(m.content));
    else if (m.role === "tool") push("user", [{ type: "tool_result", tool_use_id: m.tool_call_id, content: String(m.content ?? "") }]);
    else {
      const content = (Array.isArray(m.content) ? m.content : m.content ? [m.content] : []).map(part);
      for (const c of m.tool_calls ?? []) {
        let input = {}; try { input = JSON.parse(c.function?.arguments || "{}"); } catch { /* the tool already answered with an error */ }
        content.push({ type: "tool_use", id: c.id, name: c.function?.name, input });
      }
      if (content.length) push(m.role, content);
    }
  }
  const tools = (body.tools ?? []).map((t: any) => ({ name: t.function.name, description: t.function.description, input_schema: t.function.parameters }));
  return {
    model, messages,
    // Tools and the system text come first in every request and never change, so they are read from the cache at a tenth of the price.
    ...(system.length ? { system: [{ type: "text", text: system.join("\n\n"), cache_control: { type: "ephemeral" } }] } : {}),
    ...(tools.length ? { tools } : {}),
    // Thinking counts against max_tokens, so a thinking request gets room for it. No temperature: this model may refuse it.
    max_tokens: (Number(body.max_tokens) || 1500) + (effort === "low" ? 500 : 4000),
    ...(effort === "low" ? { thinking: { type: "disabled" } } : { output_config: { effort: "low" } }),
  };
}

/** Back to { choices: [{ message }], usage }. A refusal or a reply cut in the middle has no message, so the next model is asked. */
export function fromClaude(d: any, model: string) {
  const u = d?.usage ?? {}, p = PRICE[model] ?? [0, 0, 0, 0];
  const fresh = Number(u.input_tokens) || 0, wrote = Number(u.cache_creation_input_tokens) || 0, read = Number(u.cache_read_input_tokens) || 0, out = Number(u.output_tokens) || 0;
  const blocks = Array.isArray(d?.content) ? d.content : [];
  const calls = blocks.filter((b: any) => b.type === "tool_use").map((b: any) => ({ id: b.id, type: "function", function: { name: b.name, arguments: JSON.stringify(b.input ?? {}) } }));
  const text = blocks.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  const ok = (d?.stop_reason === "end_turn" || d?.stop_reason === "tool_use") && (text || calls.length);
  return {
    choices: ok ? [{ message: { role: "assistant", content: text, ...(calls.length ? { tool_calls: calls } : {}) } }] : [],
    usage: { prompt_tokens: fresh + wrote + read, completion_tokens: out, cached_tokens: read, usd: (fresh * p[0] + out * p[1] + wrote * p[2] + read * p[3]) / 1e6 },
  };
}

export async function askClaude(key: string, model: string, body: unknown, effort: "low" | undefined, signal: AbortSignal): Promise<Response> {
  return await fetch(URL_, {
    method: "POST", signal,
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify(toClaude(body, model, effort)),
  });
}
