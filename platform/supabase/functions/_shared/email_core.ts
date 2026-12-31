// Text of the automatic student emails. Pure functions, so they can be tested without sending anything.
export type EmailKind = "start" | "trial_ending" | "term2" | "review" | "summer";
export interface EmailData { kind: EmailKind; name: string; started: boolean; site: string; unsubscribe: string; free_until?: string | null; news?: string[]; paid_until?: string; prices?: { term: number; list: number; left: number; review: number; summer: number } }
interface Content { subject: string; button: string; lines: string[]; lists?: { title: string; items: string[] }[]; offer?: string; after?: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
/** First name only, one line, no links: the name is typed by the student. */
export const firstName = (s: string) => { const n = s.trim().split(/\s+/)[0]?.slice(0, 30) ?? ""; return /[.:/@<>]/.test(n) ? "" : n; };

const day = (iso: string) => new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(new Date(iso));

const date = (iso: string) => new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(new Date(iso));

/** Start of the second term: what the student gains, what Mo3ed gives, and the free week when they got one. */
function term2(d: EmailData): Content {
  return {
    subject: "الترم التاني بدأ، ابدأه وإنت فاهم", button: "ابدأ أول محاضرة",
    lines: ["الترم لسه في أوله، وده أحسن وقت تمسك المادة قبل ما المحاضرات تتراكم."],
    lists: [
      { title: "هتستفيد إيه؟", items: [
        "تفهم المحاضرة بالمصري، حتى لو المادة كلها بالإنجليزي.",
        "تعرف إنت واقف فين، لأن كل درس بعده سؤال فهم.",
        "تدخل الامتحان بخطة مذاكرة يوم بيوم، مش مذاكرة ليلة الامتحان."] },
      { title: "مُعيد بيوفرلك إيه؟", items: [
        "شرح لمحاضرتك إنت: ارفعها PDF أو صوّرها بالموبايل.",
        "شرح بالصوت على السبورة، فكرة فكرة، بأمثلة محلولة.",
        "معنى المصطلحات الإنجليزي، والكود سطر سطر.",
        "اسأل في أي حتة مش واضحة، أو صوّر مسألة وخد شرحها.",
        "ملخص لكل درس، وخطة مذاكرة على ميعاد امتحانك."] },
      ...(d.news?.length ? [{ title: "الجديد على مُعيد", items: d.news }] : [])],
    offer: d.free_until ? `هدية بداية الترم: أسبوع مجاني جديد، مفتوح ليك من دلوقتي لحد ${day(d.free_until)}.` : undefined,
    after: d.prices ? `لو حبيت تكمّل: الترم كله بكل موادك بـ ${d.prices.term} جنيه${d.prices.left > 0 ? ` بدل ${d.prices.list}، لأول المشتركين (فاضل ${d.prices.left} مكان)` : ""}، ${d.paid_until ? `ومفتوح ليك من يوم الاشتراك لحد ${date(d.paid_until)}` : "لآخر الترم"}.` : undefined,
  };
}

/** Before the exams: the final review package. No free week, and nothing here that needs the shared past-exams bank. */
function review(d: EmailData): Content {
  return {
    subject: "امتحاناتك قربت؟ لمّ المادة كلها في مكان واحد", button: "ابدأ المراجعة",
    lines: ["الامتحانات على الأبواب. لو المادة كبيرة والوقت ضيق، المراجعة النهائية على مُعيد معمولة للأيام دي."],
    lists: [
      { title: "هتستفيد إيه؟", items: [
        "تراجع المادة كلها من ملخص واحد، بدل ما تلف على كل المحاضرات.",
        "تعرف إيه اللي شكله هييجي في الامتحان، وتركّز عليه.",
        "تدخل اللجنة وإنت مجرّب أسئلة شبه الامتحان."] },
      { title: "مُعيد بيوفرلك إيه؟", items: [
        "ملخص لكل محاضرة ترفعها: أهم النقط والمصطلحات، وتقدر تطبعه.",
        "امتحانات تجريبية بأسلوب دكتورك: الصق امتحان سنة فاتت، ومُعيد يعملك أسئلة شبهه من محاضراتك.",
        "اسأل في أي نقطة وقفت معاك.",
        "خطة مذاكرة على ميعاد امتحانك."] }],
    after: d.prices ? `المراجعة النهائية: ${d.prices.review} جنيه لكل موادك، ${d.paid_until ? `ومفتوحة ليك لحد ${date(d.paid_until)}` : "لآخر الترم"}.` : undefined,
  };
}

/** After the exams: the summer course. The first line lets students without one skip it. */
function summer(d: EmailData): Content {
  return {
    subject: "عندك مادة صيفي؟ خلّصها وإنت فاهم", button: "ابدأ مادة الصيفي",
    lines: ["لو عندك مادة صيفي السنة دي، الوقت قصير والمحاضرات كتير. مُعيد يمشي معاك فيها خطوة خطوة."],
    lists: [
      { title: "هتستفيد إيه؟", items: [
        "تفهم المادة من الأول بالمصري، حتى لو ما حضرتش.",
        "تعرف نقط ضعفك بدري، وتلحق تصلّحها قبل الامتحان.",
        "تمشي بخطة على قد الأسابيع اللي معاك."] },
      { title: "مُعيد بيوفرلك إيه؟", items: [
        "شرح لمحاضراتك إنت بالصوت على السبورة، فكرة فكرة، بأمثلة محلولة.",
        "معنى المصطلحات الإنجليزي، والكود سطر سطر.",
        "أسئلة وتدريب بعد كل درس.",
        "ملخص للمادة، وخطة على ميعاد امتحانك."] },
      ...(d.news?.length ? [{ title: "الجديد على مُعيد", items: d.news }] : [])],
    after: d.prices ? `الكورس الصيفي: ${d.prices.summer} جنيه للمادة، ومفتوحة ليك 5 أسابيع من يوم الاشتراك.` : undefined,
  };
}

export function buildEmail(d: EmailData): { subject: string; html: string; text: string } {
  const n = firstName(d.name), hi = n ? `أهلاً ${n}،` : "أهلاً،";
  const c: Content = d.kind === "term2" ? term2(d) : d.kind === "review" ? review(d) : d.kind === "summer" ? summer(d) : d.kind === "start"
    ? { subject: "أول درس ليك على مُعيد لسه مستنيك", button: "ابدأ أول درس",
        lines: ["سجّلت في مُعيد ولسه ما بدأتش أول درس.", "ارفع محاضرة واحدة، حتى لو بالإنجليزي، ومُعيد هيشرحهالك بالمصري فكرة فكرة.", "أسبوعك المجاني شغال دلوقتي."] }
    : { subject: "أسبوعك المجاني على مُعيد قرّب يخلص", button: d.started ? "كمّل مذاكرة" : "جرّب دلوقتي",
        lines: d.started
          ? ["أسبوعك المجاني هيخلص خلال يومين.", "الدروس اللي ذاكرتها هتفضل مفتوحة تقراها. عشان تكمّل دروس جديدة، افتح المادة واختار الباقة اللي تناسبك."]
          : ["أسبوعك المجاني هيخلص خلال يومين، ولسه ما جرّبتش أول درس.", "ارفع محاضرة واحدة وشوف الشرح بنفسك قبل ما يخلص."] };
  const help = "لو وقفت في أي خطوة، رد على الإيميل ده وهنساعدك.";
  const stop = "مش عايز إيميلات تانية من مُعيد؟";
  const lists = c.lists ?? [];
  const text = [hi, "", ...c.lines, "", ...lists.flatMap((l) => [l.title, ...l.items.map((i) => `- ${i}`), ""]), ...(c.offer ? [c.offer, ""] : []), `${c.button}: ${d.site}`, "", ...(c.after ? [c.after, ""] : []), help, "", `${stop} ${d.unsubscribe}`].join("\n");
  const p = (s: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.8">${esc(s)}</p>`;
  const ul = (l: { title: string; items: string[] }) => `<p style="margin:18px 0 8px;font-size:17px;font-weight:bold;color:#1f6f5c">${esc(l.title)}</p><ul style="margin:0 0 14px;padding:0 20px 0 0">${l.items.map((i) => `<li style="margin:0 0 6px;font-size:16px;line-height:1.7">${esc(i)}</li>`).join("")}</ul>`;
  const offer = c.offer ? `<p style="margin:18px 0;padding:14px 16px;background:#fff4dc;border-radius:12px;font-size:16px;line-height:1.7;font-weight:bold">${esc(c.offer)}</p>` : "";
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f6f8f7;font-family:Tahoma,Arial,sans-serif;color:#16322b"><div dir="rtl" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px;text-align:right">
<p style="margin:0 0 20px;font-size:22px;font-weight:bold;color:#1f6f5c"><a href="${esc(d.site)}" style="color:#1f6f5c;text-decoration:none"><img src="${esc(d.site)}/email-logo.png" width="132" height="48" alt="مُعيد" style="display:block;border:0;width:132px;height:48px"></a></p>
${p(hi)}${c.lines.map(p).join("")}${lists.map(ul).join("")}${offer}<p style="margin:22px 0"><a href="${esc(d.site)}" style="display:inline-block;background:#1f6f5c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:12px">${esc(c.button)}</a></p>
${c.after ? p(c.after) : ""}${p(help)}<p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #dfe7e4;font-size:13px;color:#52665f">${esc(stop)} <a href="${esc(d.unsubscribe)}" style="color:#1f6f5c">إيقاف الإيميلات</a></p></div></body></html>`;
  return { subject: c.subject, html, text };
}
