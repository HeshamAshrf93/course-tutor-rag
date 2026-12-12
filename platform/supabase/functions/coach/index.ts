// Study Coach agent: plans a student's days until a quiz/midterm/final.
// The model works in a tool-calling loop (get_assessment -> get_weak_spots -> save_plan). Every plan is validated
// server-side before it is saved; if the model fails or keeps producing invalid plans, a deterministic planner takes over.
import { json, serviceClient, str, studentClient } from "../_shared/common.ts";
import { cairoToday, type Ctx, fallbackPlan } from "../_shared/coach_plan.ts";
import { runAgent } from "../_shared/coach_core.ts";

const DAILY_LESSONS = Number(Deno.env.get("DAILY_LESSON_LIMIT") ?? "25");
const UUID = /^[0-9a-f-]{36}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const student = await studentClient(req);
  if (!student) return json(req, { error: "unauthorized" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }
  if (body?.action !== "plan") return json(req, { error: "bad_request" }, 400);

  const assessmentId = str(body.assessment_id, 40);
  const minutes = Math.min(240, Math.max(20, Math.round(Number(body.minutes_per_day) || 60)));
  if (!UUID.test(assessmentId)) return json(req, { error: "bad_request" }, 400);

  const { data: a } = await student.db.from("assessments").select("*").eq("id", assessmentId).maybeSingle();
  if (!a) return json(req, { error: "not_found" }, 404);
  const today = cairoToday();
  if (a.due_date < today) return json(req, { error: "past_date" }, 400);

  // Scope: chosen lectures, or every lecture of the subject/course.
  let docQ = student.db.from("documents").select("id, title, subject_id, course_id");
  if (a.document_ids?.length) docQ = docQ.in("id", a.document_ids);
  else if (a.course_id) docQ = docQ.eq("course_id", a.course_id);
  else {
    const { data: s } = await student.db.from("subjects").select("id, course_id").eq("id", a.subject_id).maybeSingle();
    docQ = s?.course_id ? docQ.eq("course_id", s.course_id) : docQ.eq("subject_id", a.subject_id);
  }
  const { data: docs } = await docQ.limit(40);
  if (!docs?.length) return json(req, { error: "no_lectures" }, 400);

  const svc = serviceClient();
  const { data: access } = await svc.rpc("document_access", { p_user: student.userId, p_document: docs[0].id, p_kind: "review", p_free_lessons: 0, p_free_questions: 0 });   // the exam plan is part of the review package
  if (access !== "paid" && access !== "trial") return json(req, { error: "payment_required" }, 402);
  const { data: ok } = await svc.rpc("bump_usage", { p_user: student.userId, p_kind: "lesson", p_limit: DAILY_LESSONS });
  if (!ok) return json(req, { error: "daily_limit" }, 429);

  const { data: parts } = await svc.rpc("weak_spots", { p_user: student.userId, p_documents: docs.map((d: any) => d.id) });
  const ctx: Ctx = { today, due: a.due_date, minutes, assessment: a, docs: docs.map((d: any) => ({ id: d.id, title: d.title })), parts: (parts ?? []).slice(0, 120) };

  const t0 = Date.now();
  const agent = await runAgent(ctx);
  const mode = agent.plan ? "agent" : "fallback";
  const plan = agent.plan ?? fallbackPlan(ctx);
  console.log(JSON.stringify({ event: "coach_plan", mode, steps: agent.trace, tasks: plan.tasks.length, ms: Date.now() - t0 }));

  await svc.from("plan_tasks").delete().eq("user_id", student.userId).eq("assessment_id", a.id);
  const rows = plan.tasks.map((t: any) => ({ ...t, user_id: student.userId, assessment_id: a.id }));
  const { error: insErr } = await svc.from("plan_tasks").insert(rows);
  if (insErr) { console.error("plan_insert", insErr.message); return json(req, { error: "upstream" }, 502); }
  await svc.from("plan_summaries").upsert({ user_id: student.userId, assessment_id: a.id, summary: { ...plan.summary, mode, steps: agent.trace }, minutes_per_day: minutes, created_at: new Date().toISOString() });
  return json(req, { mode, steps: agent.trace, tasks: rows.length, summary: plan.summary });
});
