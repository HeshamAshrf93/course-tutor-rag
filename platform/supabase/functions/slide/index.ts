// The student selects a part of his slide and Mo3ed translates or explains it. The file stays on his device: only the
// selected text, or a small picture of the selected part when it has no text, reaches the server. The picture is not stored.
import { json, LlmError, overLimit, giveBack, serve, serviceClient, str, studentClient } from "../_shared/common.ts";
import { MODES, runSlide, type SlideMode } from "../_shared/slide_core.ts";

const DAILY_QUESTIONS = Number(Deno.env.get("DAILY_QUESTION_LIMIT") ?? "60");
const DAILY_VISION = Number(Deno.env.get("DAILY_VISION_LIMIT") ?? "60");
const UUID = /^[0-9a-f-]{36}$/;
const IMAGE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE = 1_400_000;   // about 1 MB

serve("slide", async (req) => {
  if (req.method === "OPTIONS") return json(req, "ok");
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const student = await studentClient(req);
  if (!student) return json(req, { error: "unauthorized" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }

  const documentId = str(body?.document_id, 40), page = Math.round(Number(body?.page));
  const mode = body?.mode as SlideMode, text = str(body?.text, 3000), previous = str(body?.previous, 2500);
  const image = typeof body?.image === "string" ? body.image : "";
  if (!UUID.test(documentId) || !MODES.includes(mode) || !(page >= 1 && page <= 5000)) return json(req, { error: "bad_request" }, 400);
  if (image ? image.length > MAX_IMAGE || !IMAGE.test(image) : text.length < 2) return json(req, { error: image ? "bad_image" : "bad_request" }, 400);

  // RLS: only the student's own lecture (or his course's) is found.
  const { data: doc } = await student.db.from("documents").select("id").eq("id", documentId).maybeSingle();
  if (!doc) return json(req, { error: "not_found" }, 404);
  const { data: sec } = await student.db.from("sections").select("page_from, page_to, body")
    .eq("document_id", documentId).lte("page_from", page).gte("page_to", page).order("page_from").limit(1).maybeSingle();

  const svc = serviceClient();
  const { data: access } = await svc.rpc("document_access", { p_user: student.userId, p_document: documentId, p_kind: "question", p_free_lessons: 0, p_free_questions: 0 });
  if (access !== "paid" && access !== "trial") return json(req, { error: "payment_required" }, 402);
  const kind = image ? "vision" : "question";
  const over = await overLimit(svc, student.userId, kind, image ? DAILY_VISION : DAILY_QUESTIONS);
  if (over) return json(req, { error: over }, over === "upstream" ? 503 : 429);

  try {
    const { answer } = await runSlide({ mode, text, image: image || undefined, previous, context: sec ? `[صفحات ${sec.page_from}-${sec.page_to}]\n${sec.body.slice(0, 5000)}` : "" });
    if (!answer.readable) await giveBack(svc, student.userId, kind);   // nothing useful came back
    return json(req, { answer });
  } catch (e) {
    const code = e instanceof LlmError ? e.code : "upstream";
    await giveBack(svc, student.userId, kind);
    console.error("slide_failed", code, (e as Error).message);
    return json(req, { error: code }, code === "rate_limited" ? 503 : 502);
  }
});
