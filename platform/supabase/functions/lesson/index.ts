import { addDetail, LESSON_SYSTEM as SYSTEM, LESSON_VERSION, validate } from "../_shared/lesson_core.ts";
import { asMaterial, json, LlmError, llmJson, serviceClient, str, studentClient } from "../_shared/common.ts";

const DAILY_LESSONS = Number(Deno.env.get("DAILY_LESSON_LIMIT") ?? "25");
const FREE_LESSONS = Number(Deno.env.get("FREE_TRIAL_LESSONS") ?? "3");
const FREE_QUESTIONS = Number(Deno.env.get("FREE_TRIAL_QUESTIONS") ?? "5");

async function build(section: any): Promise<{ lesson: any; model: string }> {
  const prompt = `الجزء ده من صفحة ${section.page_from} لصفحة ${section.page_to}.\n${asMaterial(section.body)}`;
  const { data, model } = await llmJson(SYSTEM, prompt, 3000);
  return { lesson: validate(data, section.page_from, section.page_to), model };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const student = await studentClient(req);
  if (!student) return json(req, { error: "unauthorized" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }
  const sectionId = str(body?.section_id, 40);
  if (!/^[0-9a-f-]{36}$/.test(sectionId)) return json(req, { error: "bad_request" }, 400);

  // RLS: the student can only read their own section.
  const { data: section } = await student.db.from("sections")
    .select("id, document_id, page_from, page_to, body").eq("id", sectionId).maybeSingle();
  if (!section) return json(req, { error: "not_found" }, 404);

  // Access first: a cached lesson (own or shared from a course) is still behind the trial/payment rule.
  const svc = serviceClient();
  const { data: access } = await svc.rpc("document_access", {
    p_user: student.userId, p_document: section.document_id, p_kind: "lesson", p_free_lessons: FREE_LESSONS, p_free_questions: FREE_QUESTIONS,
  });
  const { data: cached } = await student.db.from("lessons").select("content, user_id").eq("section_id", sectionId).maybeSingle();
  if (access !== "paid" && access !== "trial") {
    // Closed subject (or review only): a lesson this student already studied stays readable, read-only.
    // Nothing new is generated and the questions/lab/ask stay locked.
    if (cached) {
      const studied = cached.user_id === student.userId || !!(await svc.from("learning_events").select("id")
        .eq("user_id", student.userId).eq("section_id", sectionId).limit(1).maybeSingle()).data;
      if (studied) return json(req, { lesson: cached.content, cached: true, read_only: true });
    }
    return json(req, { error: access === "review_only" ? "upgrade_required" : "payment_required" }, 402);
  }
  if (cached) {
    if (Number(cached.content?.v ?? 1) >= LESSON_VERSION) return json(req, { lesson: cached.content, cached: true });
    // Older lesson: rebuild it once in the current style (or only add the missing detail). If that can't happen now, it opens as it was.
    try {
      const { data: ok } = await svc.rpc("bump_usage", { p_user: student.userId, p_kind: "lesson", p_limit: DAILY_LESSONS });
      if (!ok) return json(req, { lesson: cached.content, cached: true });
      let base = cached.content, model: string | undefined;
      if (Number(base?.base ?? 0) < LESSON_VERSION) ({ lesson: base, model } = await build(section));
      const better = await addDetail(base, section.body);
      await svc.from("lessons").update({ content: better, ...(model ? { model } : {}) }).eq("section_id", sectionId);
      return json(req, { lesson: better, cached: true });
    } catch (e) {
      console.error("lesson_detail_failed", (e as Error).message);
      return json(req, { lesson: cached.content, cached: true });
    }
  }

  const { data: allowed } = await svc.rpc("bump_usage", { p_user: student.userId, p_kind: "lesson", p_limit: DAILY_LESSONS });
  if (!allowed) return json(req, { error: "daily_limit" }, 429);

  try {
    let { lesson, model } = await build(section);
    try { lesson = await addDetail(lesson, section.body); }
    catch (e) { console.error("lesson_detail_failed", (e as Error).message); }   // retried on the next open
    await svc.from("lessons").upsert({ section_id: sectionId, user_id: student.userId, content: lesson, model });
    return json(req, { lesson, cached: false });
  } catch (e) {
    const code = e instanceof LlmError ? e.code : "upstream";
    console.error("lesson_failed", code, (e as Error).message);
    return json(req, { error: code }, code === "rate_limited" ? 503 : 502);
  }
});
