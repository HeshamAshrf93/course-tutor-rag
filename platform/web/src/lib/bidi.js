// In an Arabic sentence the browser moves brackets and minus signs to the wrong side of code: "pop()" shows as "()pop" and
// "-1" as "1-". This wraps each piece of code in invisible isolate marks. For showing only: never for saving or comparing.
const AR = /[\u0600-\u06FF]/;
const CODE = /[A-Za-z_][\w.]*(?:\((?:[^()\u0600-\u06FF\n]|\([^()\u0600-\u06FF\n]*\))*\)|\[[^\]\u0600-\u06FF\n]*\])+|(?<![\w)\]\u0600-\u06FF.-])-\d+(?:\.\d+)?/g;
export const bidi = (s) => (typeof s === "string" && AR.test(s) ? s.replace(CODE, "\u2066$&\u2069") : s);
