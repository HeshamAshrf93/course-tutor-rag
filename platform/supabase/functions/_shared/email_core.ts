// Text of the automatic student emails. Pure functions, so they can be tested without sending anything.
export type EmailKind = "start" | "trial_ending";
export interface EmailData { kind: EmailKind; name: string; started: boolean; site: string; unsubscribe: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
/** First name only, one line, no links: the name is typed by the student. */
export const firstName = (s: string) => { const n = s.trim().split(/\s+/)[0]?.slice(0, 30) ?? ""; return /[.:/@<>]/.test(n) ? "" : n; };

export function buildEmail(d: EmailData): { subject: string; html: string; text: string } {
  const n = firstName(d.name), hi = n ? `أهلاً ${n}،` : "أهلاً،";
  const c = d.kind === "start"
    ? { subject: "أول درس ليك على مُعيد لسه مستنيك", button: "ابدأ أول درس",
        lines: ["سجّلت في مُعيد ولسه ما بدأتش أول درس.", "ارفع محاضرة واحدة، حتى لو بالإنجليزي، ومُعيد هيشرحهالك بالمصري فكرة فكرة.", "أسبوعك المجاني شغال دلوقتي."] }
    : { subject: "أسبوعك المجاني على مُعيد قرّب يخلص", button: d.started ? "كمّل مذاكرة" : "جرّب دلوقتي",
        lines: d.started
          ? ["أسبوعك المجاني هيخلص خلال يومين.", "الدروس اللي ذاكرتها هتفضل مفتوحة تقراها. عشان تكمّل دروس جديدة، افتح المادة واختار الباقة اللي تناسبك."]
          : ["أسبوعك المجاني هيخلص خلال يومين، ولسه ما جرّبتش أول درس.", "ارفع محاضرة واحدة وشوف الشرح بنفسك قبل ما يخلص."] };
  const help = "لو وقفت في أي خطوة، رد على الإيميل ده وهنساعدك.";
  const stop = "مش عايز إيميلات تانية من مُعيد؟";
  const text = [hi, "", ...c.lines, "", `${c.button}: ${d.site}`, "", help, "", `${stop} ${d.unsubscribe}`].join("\n");
  const p = (s: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.8">${esc(s)}</p>`;
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f6f8f7;font-family:Tahoma,Arial,sans-serif;color:#16322b"><div dir="rtl" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px;text-align:right">
<p style="margin:0 0 18px;font-size:22px;font-weight:bold;color:#1f6f5c">مُعيد</p>
${p(hi)}${c.lines.map(p).join("")}<p style="margin:22px 0"><a href="${esc(d.site)}" style="display:inline-block;background:#1f6f5c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:12px">${esc(c.button)}</a></p>
${p(help)}<p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #dfe7e4;font-size:13px;color:#52665f">${esc(stop)} <a href="${esc(d.unsubscribe)}" style="color:#1f6f5c">إيقاف الإيميلات</a></p></div></body></html>`;
  return { subject: c.subject, html, text };
}
