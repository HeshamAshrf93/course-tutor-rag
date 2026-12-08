// Calendar feed: GET /functions/v1/calendar?t=<token> → the student's study plan and exams as .ics.
// Calendar apps fetch it without signing in, so the long random token is the key (the student can reset it).
import { cors, serviceClient } from "../_shared/common.ts";
import { buildIcs, cairoTime, type IcsEvent } from "../_shared/ics.ts";

const SITE = Deno.env.get("SITE_URL") ?? "https://mo3ed.abp-ai.org";
const KIND_AR: Record<string, string> = { study: "مذاكرة", practice: "تدريب", review: "مراجعة", weakness: "تقوية", mock: "امتحان تجريبي", rest: "راحة" };
const EXAM_AR: Record<string, string> = { quiz: "كويز", midterm: "ميد ترم", final: "فاينل", practical: "عملي", other: "امتحان" };

function cairoDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f]{48}$/.test(token)) return new Response("not found", { status: 404 });

  const svc = serviceClient();
  const { data: feed } = await svc.from("calendar_feeds").select("user_id, study_hour").eq("token", token).maybeSingle();
  if (!feed) return new Response("not found", { status: 404 });
  const uid = feed.user_id;
  const from = cairoDay(-14), to = cairoDay(120);

  // the student's own exams + exams their professor set for a course they're in
  const { data: subjects } = await svc.from("subjects").select("id, name").eq("user_id", uid);
  const subjName = new Map((subjects ?? []).map((s: any) => [s.id, s.name]));
  const { data: members } = await svc.from("course_members").select("course_id").eq("user_id", uid);
  const courseIds = (members ?? []).map((m: any) => m.course_id);
  const subjIds = [...subjName.keys()];
  const exams: any[] = [];
  if (subjIds.length) {
    const { data } = await svc.from("assessments").select("id, kind, title, due_date, subject_id").in("subject_id", subjIds).gte("due_date", from).lte("due_date", to);
    exams.push(...(data ?? []));
  }
  if (courseIds.length) {
    const { data } = await svc.from("assessments").select("id, kind, title, due_date, course_id").in("course_id", courseIds).gte("due_date", from).lte("due_date", to);
    exams.push(...(data ?? []));
  }
  const { data: tasks } = await svc.from("plan_tasks").select("id, assessment_id, day, kind, title, detail, minutes, status, sort")
    .eq("user_id", uid).gte("day", from).lte("day", to).neq("status", "skipped").neq("kind", "rest").order("day").order("sort").limit(600);

  const examTitle = new Map(exams.map((a) => [a.id, a.title]));
  const events: IcsEvent[] = [];
  for (const a of exams) {
    const subject = a.subject_id ? subjName.get(a.subject_id) : "";
    events.push({
      uid: `exam-${a.id}@mo3ed`, allDay: a.due_date,
      title: `📝 ${EXAM_AR[a.kind] ?? "امتحان"}: ${a.title}${subject ? ` (${subject})` : ""}`,
      description: `ربنا يوفقك! خطة المذاكرة: ${SITE}/#/plan/${a.id}`, url: `${SITE}/#/plan/${a.id}`,
      alarmMinutes: 15 * 60,   // the evening before (all-day events start at midnight)
    });
  }
  // the day's tasks one after another, starting at the student's study hour
  const clock = new Map<string, number>();
  for (const x of tasks ?? []) {
    const startMin = clock.get(x.day) ?? feed.study_hour * 60;
    clock.set(x.day, startMin + x.minutes);
    const done = x.status === "done";
    events.push({
      uid: `task-${x.id}@mo3ed`, start: cairoTime(x.day, Math.floor(startMin / 60) % 24, startMin % 60), minutes: x.minutes,
      title: `${done ? "✓ " : ""}${KIND_AR[x.kind] ?? ""}: ${x.title}`,
      description: [x.detail, examTitle.get(x.assessment_id) ? `عشان: ${examTitle.get(x.assessment_id)}` : "", `افتح الخطة: ${SITE}/#/plan/${x.assessment_id}`].filter(Boolean).join("\n"),
      url: `${SITE}/#/plan/${x.assessment_id}`,
      alarmMinutes: done ? undefined : 10,
    });
  }

  const body = buildIcs("مُعيد: مذاكرتي", events);
  return new Response(req.method === "HEAD" ? null : body, {
    headers: { ...cors(req), "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900", "Content-Disposition": 'inline; filename="mo3ed.ics"' },
  });
});
