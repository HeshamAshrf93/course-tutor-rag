// Small animated diagrams of data structures (stack, queue, array, linked list, tree) that the model may attach.
import { str } from "./common.ts";

export const VIZ_SPEC = `"viz": رسم متحرك اختياري لما فيه data structure بتتغير (وإلا null):
{"type":"stack|queue|array|linked_list|tree","frames":[{"label":"push(5)","items":["5","3"],"focus":0}]}
- items: للـ stack أول عنصر هو الـ top، للـ queue أول عنصر هو الـ front، للـ tree بترتيب level-order و null للمكان الفاضي.
- focus: رقم العنصر اللي اتغير في الخطوة دي أو null. من 2 لـ 8 frames.`;

const VIZ_TYPES = ["stack", "queue", "array", "linked_list", "tree"];
export function cleanViz(v: any) {
  if (!v || !VIZ_TYPES.includes(v.type) || !Array.isArray(v.frames)) return null;
  const frames = v.frames.slice(0, 8).map((f: any) => ({
    label: str(f?.label, 80),
    items: (Array.isArray(f?.items) ? f.items : []).slice(0, 15).map((x: unknown) => (x === null ? null : str(String(x), 12))),
    focus: Number.isInteger(f?.focus) ? f.focus : null,
  })).filter((f: any) => f.label || f.items.length);
  return frames.length >= 1 ? { type: v.type, frames } : null;
}
