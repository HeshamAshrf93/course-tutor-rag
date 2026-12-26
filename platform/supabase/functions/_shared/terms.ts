// Makes sure every English term in the explanation gets its meaning beside it the first time it is said:
// "الـ loop (يعني التكرار)". The model is asked to do this but skips some terms, so the code finds them, asks for those
// by name, and puts the meaning in. Pure: no network, so it can be tested on its own.

const AR = /[\u0600-\u06FF]/;
const PER_STEP = 4;   // more than this in one step reads like a dictionary; the rest wait for their next mention

type Found = { term: string; key: string; end: number; explained: boolean };

/** "Nodes" and "node" are one term: explained once. */
export const termKey = (term: string) => term.toLowerCase().replace(/([^s])s$/, (m, c) => (term.length > 3 ? c : m));

/** English terms in one text, in order. Skips single letters, calls like push(x), names with _ or digits, and whole English sentences. */
export function termsIn(text: string): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9_+#'’-]*(?: [A-Za-z][A-Za-z0-9_+#'’-]*)*/g)) {
    const term = m[0], start = m.index!, end = start + term.length, before = text.slice(0, start), after = text.slice(end);
    if (term.length < 2 || /[\d_]/.test(term) || term.split(" ").length > 4) continue;
    if (/^[(\[]/.test(after) || /^\s?[=+*/%<>]/.test(after) || /^\s?[-−]\s?[A-Za-z0-9(]/.test(after) || /[=+*/<>.]\s?\(*\s?$/.test(before) || /[A-Za-z0-9)]\s?[-−]\s?\(*$/.test(before)) continue;   // code or an equation
    const explained =
      /^\s?[،,:]?\s?(?:و?(?:يعني|معناه|معناها)|اللي (?:هو|هي)|أي)\s/.test(after) ||        // loop، يعني التكرار
      new RegExp(`^\\s?\\((?=[^)]*${AR.source})`).test(after) ||                              // loop (التكرار)
      (/[\u0600-\u06FF]\s?(?:الـ?\s?)?\(\s?(?:الـ?\s?)?$/.test(before) && /^\s?\)/.test(after)) ||   // التكرار (loop)
      (/[\u0600-\u06FF]\s?،?\s?يعني (?:الـ?\s?)?$/.test(before) && /^\s?(?:[.،,!؟?)]|$)/.test(after));   // آخر واحد دخل يطلع الأول، يعني LIFO.
    out.push({ term, key: termKey(term), end, explained });
  }
  return out;
}

/** Terms no step explains at their first mention. */
export function unexplained(says: string[]): string[] {
  const seen = new Set<string>(), missing: string[] = [];
  for (const t of says.flatMap(termsIn)) {
    if (seen.has(t.key)) continue;
    seen.add(t.key);
    if (!t.explained) missing.push(t.term);
  }
  return missing;
}

/** A short spoken meaning, or "" when it isn't one. */
export function cleanMeaning(raw: unknown): string {
  const x = String(raw ?? "").replace(/\s+/g, " ").trim().replace(/^(?:يعني|معناها|معناه)\s+/, "").replace(/[.،,؛:\s]+$/, "");
  return x && x.length <= 70 && AR.test(x) && !/[()<>{}\[\]]/.test(x) ? x : "";
}

/** Adds the meanings to the steps' text. `meanings` is keyed by termKey(). */
export function explainTerms(says: string[], meanings: Map<string, string>): string[] {
  const done = new Set<string>();
  return says.map((say) => {
    let text = "", from = 0, added = 0;
    for (const t of termsIn(say)) {
      if (done.has(t.key)) continue;
      if (t.explained) { done.add(t.key); continue; }
      const mean = meanings.get(t.key);
      if (!mean || added >= PER_STEP) continue;
      // Already inside brackets, as in "rear (enqueue)": no second pair.
      const inside = say.lastIndexOf("(", t.end) > say.lastIndexOf(")", t.end - 1);
      text += say.slice(from, t.end) + (inside ? `، يعني ${mean}` : ` (يعني ${mean})`);
      from = t.end; added++; done.add(t.key);
    }
    return text + say.slice(from);
  });
}
