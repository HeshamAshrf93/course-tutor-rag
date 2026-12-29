// node scripts/test-shuffle.mjs
import assert from "node:assert/strict";
import { optionOrder } from "../src/lib/shuffle.js";
const q = (options, extra = {}) => ({ question: "سؤال؟", options, answer_index: 0, explain: "شرح", ...extra });
const seen = new Set(), firsts = [0, 0, 0, 0];
for (let n = 0; n < 4000; n++) { const o = optionOrder(q(["w", "x", "y", "z"])); assert.deepEqual([...o].sort(), [0, 1, 2, 3]); seen.add(o.join("")); firsts[o.indexOf(0)]++; }
assert.equal(seen.size, 24); assert.ok(firsts.every((x) => x > 850 && x < 1150), `uneven: ${firsts}`);
for (const l of ["كل ما سبق", "جميع الإجابات السابقة", "All of the above", "none of these"]) for (let n = 0; n < 50; n++) assert.equal(optionOrder(q(["w", l, "y", "z"])).at(-1), 1, l);
for (const c of [q(["push", "pop", "A و B", "peek"]), q(["w", "x"], { explain: "الاختيار الأول صح لأن" }), q(["w", "x", "y"], { explain: "Option B is right" })])
  for (let n = 0; n < 50; n++) assert.deepEqual(optionOrder(c), c.options.map((_, i) => i));
// Ordinary Arabic about first/last elements must still be shuffled.
const plain = q(["أول عنصر دخل", "آخر عنصر دخل", "كل العناصر", "أكبر عنصر"], { explain: "الإجابة من المحاضرة" });
assert.ok(new Set(Array.from({ length: 200 }, () => optionOrder(plain).join(""))).size > 10);
console.log("shuffle ok");
