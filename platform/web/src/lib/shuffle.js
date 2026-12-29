// Options that point at the other options ("all of the above") only make sense last; options that name others by position can't move.
const LAST = /(كل|جميع|لا شيء|ولا واحد|مفيش|أي).{0,14}(سبق|فات|فوق|الاختيارات|الإجابات)|\b(all|none|any|both) of (the|these|those)\b/i;
const BY_POSITION = /(^|\s)(الاختيار|الإجابة|اختيار|إجابة|option|choice|answer)\s+(ال)?(أول|اول|تاني|ثاني|تالت|ثالث|رابع|أولى|تانية|[أابجد1-4١-٤]|[a-d]|first|second|third|fourth)(?![\p{L}\p{N}])|^\s*\(?([a-d]|[أابجد])\)?\s*(و|and|&|\+|,)\s*\(?([a-d]|[أابجد])\)?\s*$/iu;

/** The order to show a question's options in, as original indexes: [2, 0, 3, 1]. The answer is always sent as the original index. */
export function optionOrder(check, random = Math.random) {
  const all = check.options.map((_, i) => i);
  if ([check.question, check.explain, ...check.options].some((x) => BY_POSITION.test(x ?? ""))) return all;
  const last = all.filter((i) => LAST.test(check.options[i])), move = all.filter((i) => !last.includes(i));
  for (let i = move.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [move[i], move[j]] = [move[j], move[i]]; }
  return [...move, ...last];
}
