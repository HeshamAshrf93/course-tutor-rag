const assertEquals = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
import { cleanEnglish, lostNumbers } from "../functions/_shared/english_core.ts";

Deno.test("numbers must survive: Arabic digits and thousands count, small ones may become words", () => {
  assertEquals(lostNumbers("الـ miss penalty ١٠٠ ns و 120,000 جنيه", "The penalty is 100 ns and it costs 120000 pounds."), []);
  assertEquals(lostNumbers("التيار 0.5 A والمقاومة 24", "The current is 5 A and R is 24."), ["0.5"]);
  assertEquals(lostNumbers("لو حطيت 3 أطباق", "If you put three plates"), []);
});
Deno.test("Arabic letters, an empty answer or an invented example are refused", () => {
  assertEquals(cleanEnglish({ say: "A stack يعني a pile of plates." }, false), null);
  assertEquals(cleanEnglish({ say: "" }, false), null);
  assertEquals(cleanEnglish({ say: "A stack is a pile of plates.", example: "Invented" }, false), { say: "A stack is a pile of plates.", example: null });
});
