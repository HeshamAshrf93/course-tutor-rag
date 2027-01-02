import { addDetail, BASE_VERSION, LESSON_SYSTEM as SYSTEM, LESSON_VERSION, validate } from "../_shared/lesson_core.ts";
import { runEnglish } from "../_shared/english_core.ts";
import { asMaterial, json, LlmError, llmJson, serviceClient, str, studentClient, serve, overLimit, giveBack } from "../_shared/common.ts";

const DAILY_QUESTIONS = Number(Deno.env.get("DAILY_QUESTION_LIMIT") ?? "60");
const DAILY_LESSONS = Number(Deno.env.get("DAILY_LESSON_LIMIT") ?? "25");
const FREE_LESSONS = Number(Deno.env.get("FREE_TRIAL_LESSONS") ?? "3");
const FREE_QUESTIONS = Number(Deno.env.get("FREE_TRIAL_QUESTIONS") ?? "5");

// The platform kills a request at 150 s. Stop waiting well before that, so the student always gets an answer.
const DEADLINE_MS = 110_000;
function before<T>(started: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new LlmError("rate_limited", "deadline")), Math.max(0, DEADLINE_MS - (Date.now() - started))); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

async function build(section: any): Promise<{ lesson: any; model: string }> {
  const prompt = `الجزء ده من صفحة ${section.page_from} لصفحة ${section.page_to}.\n${asMaterial(section.body)}`;
  const { data, model } = await llmJson(SYSTEM, prompt, 3000, "text", "low");
  return { lesson: validate(data, section.page_from, section.page_to), model };
}

serve("lesson", async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  const started = Date.now();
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
  if (body?.action === "english") {
    // One step again in English. Saved with the lesson, so it counts as a question only the first time.
    const n = Number(body.step), step = Number.isInteger(n) && n >= 0 ? cached?.content?.steps?.[n] : null;
    if (!step?.say) return json(req, { error: "not_found" }, 404);
    if (step.say_en?.say) return json(req, { english: step.say_en });
    const { data: ready } = await student.db.rpc("english_ready");
    if (ready !== true) return json(req, { error: "not_found" }, 404);
    const over = await overLimit(svc, student.userId, "question", DAILY_QUESTIONS);
    if (over) return json(req, { error: over }, over === "upstream" ? 503 : 429);
    try {
      const { english } = await before(started, runEnglish(step));
      const { error } = await svc.rpc("save_step_english", { p_section: sectionId, p_step: n, p_say: step.say, p_english: english });
      if (error) console.error("english_not_saved", error.message);
      return json(req, { english });
    } catch (e) {
      const code = e instanceof LlmError ? e.code : "upstream";
      await giveBack(svc, student.userId, "question");
      console.error("english_failed", code, (e as Error).message);
      return json(req, { error: code }, code === "rate_limited" ? 503 : 502);
    }
  }
  if (cached) {
    if (Number(cached.content?.v ?? 1) >= LESSON_VERSION) return json(req, { lesson: cached.content, cached: true });
    // Older lesson: rebuild it once in the current style (or only add the missing detail). If that can't happen now, it opens as it was.
    try {
      const over = await overLimit(svc, student.userId, "lesson", DAILY_LESSONS);
      if (over) return json(req, { lesson: cached.content, cached: true });
      let base = [cached.content, cached.content?.next].find((x) => Number(x?.base ?? 0) >= BASE_VERSION), model: string | undefined;
      if (!base) {
        ({ lesson: base, model } = await before(started, build(section)));
        // Keep the half-done rebuild beside the old lesson: if the next call fails, the next open continues from here.
        await svc.from("lessons").update({ content: { ...cached.content, next: base } }).eq("section_id", sectionId);
      }
      const better = await before(started, addDetail(base, section.body));
      await svc.from("lessons").update({ content: better, ...(model ? { model } : {}) }).eq("section_id", sectionId);
      return json(req, { lesson: better, cached: true });
    } catch (e) {
      console.error("lesson_detail_failed", (e as Error).message);
      return json(req, { lesson: cached.content, cached: true });
    }
  }

  const over = await overLimit(svc, student.userId, "lesson", DAILY_LESSONS);
  if (over) return json(req, { error: over }, over === "upstream" ? 503 : 429);

  try {
    let { lesson, model } = await before(started, build(section));
    // Saved before the second call, so a slow provider never costs the student the explanation itself.
    await svc.from("lessons").upsert({ section_id: sectionId, user_id: student.userId, content: lesson, model });
    try { lesson = await before(started, addDetail(lesson, section.body)); }
    catch (e) { console.error("lesson_detail_failed", (e as Error).message); }   // retried on the next open
    await svc.from("lessons").upsert({ section_id: sectionId, user_id: student.userId, content: lesson, model });
    return json(req, { lesson, cached: false });
  } catch (e) {
    const code = e instanceof LlmError ? e.code : "upstream";
    await giveBack(svc, student.userId, "lesson");
    console.error("lesson_failed", code, (e as Error).message);
    return json(req, { error: code }, code === "rate_limited" ? 503 : 502);
  }
});
