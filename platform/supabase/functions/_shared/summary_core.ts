// Lecture revision summary (prompt + cleaning). Shared by the practice function and the evals.
import { list, RULES } from "./lab.ts";
import { str } from "./common.ts";

export const SUMMARY_SYSTEM = `انت "مُعيد"، معيد جامعي مصري بيعمل ملخص مراجعة قبل الامتحان لجزء من المحاضرة.
الماتريال جوه <material>، ومكتوب قبل كل جزء أرقام صفحاته.
${RULES}
- لخّص اللي في الماتريال بس، من غير معلومات من برّه.
- النقط قصيرة وواضحة بالمصري، والمصطلحات العلمية تفضل بلغتها الأصلية (زي stack أو enzyme).
- "terms" للمصطلحات المهمة ومعناها في سطر. "exam" لـ 1-3 حاجات شكلها هتيجي في الامتحان (تعريف، مقارنة، خطوات، قانون).
رجّع JSON بس:
{"title": "عنوان الجزء", "points": ["..."], "terms": [{"term": "...", "meaning": "..."}], "exam": ["..."], "page_from": 1, "page_to": 4}`;
export const SUMMARY_CHARS = 7000;

/** Keeps only well-formed fields. Returns null when the model gave no points. */
export function cleanSummary(data: any, from: number, to: number) {
  const points = list(data?.points, 10, 300);
  if (points.length === 0) return null;
  const terms = (Array.isArray(data?.terms) ? data.terms : []).slice(0, 10)
    .map((t: any) => ({ term: str(t?.term, 80), meaning: str(t?.meaning, 240) })).filter((t: any) => t.term && t.meaning);
  return { title: str(data?.title, 120) || `صفحات ${from}-${to}`, points, terms, exam: list(data?.exam, 3, 240), page_from: from, page_to: to };
}
