import { type Mistake, runAsk } from "../_shared/ask_core.ts";
import { json, LlmError, serviceClient, str, studentClient, serve, overLimit, giveBack } from "../_shared/common.ts";

const DAILY_QUESTIONS = Number(Deno.env.get("DAILY_QUESTION_LIMIT") ?? "60");
const FREE_LESSONS = Number(Deno.env.get("FREE_TRIAL_LESSONS") ?? "3");
const FREE_QUESTIONS = Number(Deno.env.get("FREE_TRIAL_QUESTIONS") ?? "5");

/** Up to 3 open mistakes from the same subject. Quality gate: used only while the latest finished "memory" eval passed,
 *  so an answer never leans on the student's memory before that was measured. Any failure means a normal answer. */
async function memoryFor(student: any, svc: any, sectionId: string): Promise<Mistake[]> {
  try {
    const { data } = await student.db.rpc("my_open_mistakes", { p_section: sectionId, p_limit: 3 });
    if (!data?.length) return [];
    // A run where the model was busy proves nothing either way, so it is skipped.
    const { data: run } = await svc.from("eval_runs").select("passed").eq("suite", "memory").eq("engine", "live").eq("status", "done")
      .eq("metrics->>errors", "0").order("created_at", { ascending: false }).limit(1).maybeSingle();
    return run?.passed === true ? data : [];
  } catch (e) { console.error("memory_failed", (e as Error).message); return []; }
}

const WORD = /[\p{L}\p{N}]{3,}/gu;

serve("ask", async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const student = await studentClient(req);
  if (!student) return json(req, { error: "unauthorized" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }
  const documentId = str(body?.document_id, 40);
  const sectionId = str(body?.section_id, 40);
  const question = str(body?.question, 500);
  if (!/^[0-9a-f-]{36}$/.test(documentId) || question.length < 3) return json(req, { error: "bad_request" }, 400);

  // Current section first (if any), then keyword matches inside the same document. RLS limits both to the student.
  const picked = new Map<string, { page_from: number; page_to: number; body: string }>();
  if (/^[0-9a-f-]{36}$/.test(sectionId)) {
    const { data } = await student.db.from("sections").select("id, page_from, page_to, body")
      .eq("id", sectionId).eq("document_id", documentId).maybeSingle();
    if (data) picked.set(data.id, data);
  }
  const words = [...new Set((question.toLowerCase().match(WORD) ?? []))].slice(0, 12);
  if (words.length) {
    const { data } = await student.db.rpc("search_sections", { p_document: documentId, p_query: words.join(" | "), p_limit: 3 });
    for (const s of data ?? []) if (picked.size < 3) picked.set(s.id, s);
  }
  if (picked.size === 0) return json(req, { answer: { found: false, answer: "", pages: [] } });

  const svc = serviceClient();
  const { data: access } = await svc.rpc("document_access", {
    p_user: student.userId, p_document: documentId, p_kind: "question", p_free_lessons: FREE_LESSONS, p_free_questions: FREE_QUESTIONS,
  });
  if (access !== "paid" && access !== "trial") return json(req, { error: "payment_required" }, 402);

  const over = await overLimit(svc, student.userId, "question", DAILY_QUESTIONS);
  if (over) return json(req, { error: over }, over === "upstream" ? 503 : 429);

  const context = [...picked.values()]
    .map((s) => `[صفحات ${s.page_from}-${s.page_to}]\n${s.body.slice(0, 4500)}`).join("\n\n");
  const pages = new Set<number>();
  for (const s of picked.values()) for (let p = s.page_from; p <= s.page_to; p++) pages.add(p);

  try {
    const memory = await memoryFor(student, svc, [...picked.keys()][0]);
    const { answer } = await runAsk(context, pages, question, memory);
    await svc.from("questions").insert({ user_id: student.userId, document_id: documentId, question, answer });
    return json(req, { answer });
  } catch (e) {
    const code = e instanceof LlmError ? e.code : "upstream";
    await giveBack(svc, student.userId, "question");
    console.error("ask_failed", code, (e as Error).message);
    return json(req, { error: code }, code === "rate_limited" ? 503 : 502);
  }
});
