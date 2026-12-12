const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const KINDS = ["study", "practice", "review", "weakness", "mock", "rest"] as const;

export const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export type Part = { document_id: string; doc_title: string; idx: number; pages: string; heading: string; lesson_done: boolean; right: number; wrong: number };
export type Ctx = { today: string; due: string; minutes: number; assessment: any; docs: { id: string; title: string }[]; parts: Part[] };

export const status = (p: Part) => {
  const n = p.right + p.wrong;
  if (n >= 2 && p.right / n < 0.6) return "weak";
  if (!p.lesson_done && n === 0) return "new";
  return "ok";
};
export const accuracy = (p: Part) => (p.right + p.wrong ? Math.round((100 * p.right) / (p.right + p.wrong)) : null);

export function validate(ctx: Ctx, raw: any): { tasks: any[]; summary: any; errors: string[] } {
  const errors: string[] = [];
  const last = ctx.due;
  const docIds = new Set(ctx.docs.map((d) => d.id));
  const partKeys = new Set(ctx.parts.map((p) => `${p.document_id}:${p.idx}`));
  const perDay = new Map<string, number>();
  const tasks = (Array.isArray(raw?.tasks) ? raw.tasks : []).slice(0, 80).map((t: any, i: number) => {
    const day = str(t?.day, 10), kind = str(t?.kind, 12), title = str(t?.title, 160);
    const minutes = Math.round(Number(t?.minutes));
    const doc = str(t?.document_id, 40) || null;
    const idx = Number.isInteger(t?.section_idx) ? t.section_idx : null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < ctx.today || day > last) errors.push(`task ${i}: day ${day} outside ${ctx.today}..${last}`);
    if (!KINDS.includes(kind as any)) errors.push(`task ${i}: bad kind ${kind}`);
    if (title.length < 2) errors.push(`task ${i}: empty title`);
    else if (!/[\u0600-\u06FF]/.test(title)) errors.push(`task ${i}: title must be Egyptian Arabic (English only for terms)`);
    if (!(minutes >= 5 && minutes <= 240)) errors.push(`task ${i}: minutes ${minutes}`);
    if (doc && !docIds.has(doc)) errors.push(`task ${i}: document_id not in scope`);
    if (doc && idx !== null && !partKeys.has(`${doc}:${idx}`)) errors.push(`task ${i}: section_idx ${idx} not found`);
    perDay.set(day, (perDay.get(day) ?? 0) + (minutes || 0));
    return { day, kind, title, detail: str(t?.detail, 600), document_id: doc, section_idx: doc ? idx : null, minutes, sort: i };
  });
  if (tasks.length === 0) errors.push("no tasks");
  for (const [day, m] of perDay) if (m > ctx.minutes * 1.15) errors.push(`day ${day}: ${m} minutes > limit ${ctx.minutes}`);
  const list = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 6).map((x) => str(x, 200)).filter(Boolean);
  const summary = { strategy: str(raw?.summary?.strategy, 600), focus: list(raw?.summary?.focus), weak: list(raw?.summary?.weak), missing: list(raw?.summary?.missing) };
  if (!summary.strategy) errors.push("summary.strategy missing");
  // Weak parts need focused work (weakness or practice), when there is time for it.
  if (daysBetween(ctx.today, ctx.due) >= 3) {
    for (const p of ctx.parts) if (status(p) === "weak" && !tasks.some((t: any) => t.document_id === p.document_id && t.section_idx === p.idx && (t.kind === "weakness" || t.kind === "practice")))
      errors.push(`weak part ${p.document_id}:${p.idx} needs a weakness or practice task`);
  }
  return { tasks, summary, errors };
}

/** Deterministic planner: same rules, no model. Used when the agent fails. */
export function fallbackPlan(ctx: Ctx) {
  const note = (ctx.assessment.scope_note || "").toLowerCase();
  const score = (p: Part) => ({ weak: 3, new: 2, ok: 0.5 }[status(p)] ?? 1) + (note && note.includes(p.doc_title.toLowerCase().slice(0, 12)) ? 2 : 0);
  const parts = [...ctx.parts].sort((a, b) => score(b) - score(a));
  const span = Math.max(1, daysBetween(ctx.today, ctx.due));
  const days = Array.from({ length: span }, (_, i) => addDays(ctx.today, i));
  const used = new Map<string, number>();
  const tasks: any[] = [];
  const put = (day: string, t: any) => {
    if ((used.get(day) ?? 0) + t.minutes > ctx.minutes) return false;
    used.set(day, (used.get(day) ?? 0) + t.minutes); tasks.push({ day, ...t, sort: tasks.length }); return true;
  };
  const studyDays = days.length > 2 ? days.slice(0, -1) : days;
  let d = 0;
  for (const p of parts) {
    const ref = { document_id: p.document_id, section_idx: p.idx };
    const label = `${p.doc_title} (ص ${p.pages})`;
    const st = status(p);
    for (let tries = 0; tries < studyDays.length; tries++) {
      const day = studyDays[(d + tries) % studyDays.length];
      const kind = st === "weak" ? "weakness" : st === "new" ? "study" : "review";
      if (put(day, { kind, title: `${kind === "weakness" ? "ركّز على" : kind === "study" ? "ذاكر" : "راجع"} ${label}`, detail: p.heading, minutes: st === "ok" ? 15 : 30, ...ref })) {
        put(day, { kind: "practice", title: `حل أسئلة على ${label}`, detail: "", minutes: 15, ...ref });
        const back = days[Math.min(days.indexOf(day) + 2, days.length - 1)];
        if (st !== "ok") put(back, { kind: "review", title: `مراجعة سريعة: ${label}`, detail: "", minutes: 10, ...ref });
        d = (d + tries + 1) % studyDays.length;
        break;
      }
    }
  }
  const mockDay = days.length > 1 ? days[days.length - 1] : days[0];
  put(mockDay, { kind: "mock", title: "امتحان تجريبي شامل", detail: "حل أسئلة من كل المحاضرات في وقت محدد", minutes: Math.min(45, ctx.minutes), document_id: null, section_idx: null });
  put(ctx.due, { kind: "review", title: "مراجعة خفيفة للنقط الضعيفة قبل الامتحان", detail: "", minutes: 15, document_id: null, section_idx: null });
  const weak = ctx.parts.filter((p) => status(p) === "weak").map((p) => `${p.doc_title} — ص ${p.pages} (${accuracy(p)}%)`).slice(0, 6);
  return {
    tasks,
    summary: {
      strategy: `باقي ${daysBetween(ctx.today, ctx.due)} يوم. هنبدأ بالأجزاء الضعيفة واللي لسه متذاكرتش، وبعد كل جزء أسئلة، ونراجع بعدها بيومين، وقبل الامتحان امتحان تجريبي.`,
      focus: ctx.assessment.scope_note ? [ctx.assessment.scope_note.slice(0, 200)] : ctx.docs.slice(0, 4).map((x) => x.title),
      weak,
    },
  };
}

