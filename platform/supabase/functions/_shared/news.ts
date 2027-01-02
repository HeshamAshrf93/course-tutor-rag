// What is new for students. The start-of-term email picks the latest lines from here by itself.
// RULE: every pull request that ships something students can see adds one line here, in the same pull request.
// Write what the student gets, in short Egyptian Arabic, and only what already works on the site.
export interface News { since: string; text: string }   // since = the day it went live (YYYY-MM-DD)

export const NEWS: News[] = [
  { since: "2026-12-26", text: "ضيف ميعاد امتحانك على تقويم جوجل من جوه مُعيد." },
  { since: "2026-12-30", text: "مُعيد بقى فاكر غلطاتك: بيفكّرك بآخر غلطة قبل الدرس اللي بعده، وتقدر تشوفها وتمسحها في أي وقت." },
  { since: "2027-01-01", text: "الاشتراك بقى بالترم كله: كل موادك مفتوحة باشتراك واحد، والمادة اللي تضيفها بعدين بتتفتح لوحدها." },
  { since: "2027-01-02", text: "امتحانات سنين فاتت لمواد حاسبات: تعرف شكل الامتحان ومواضيعه، وتفتح الورقة من مصدرها." },
];

/** The newest `max` lines that are live on `today`, newest first. */
export function latestNews(today: string, max = 4, list: News[] = NEWS): string[] {
  return list.map((n, i) => ({ ...n, i })).filter((n) => n.since <= today)
    .sort((a, b) => b.since.localeCompare(a.since) || b.i - a.i).slice(0, max).map((n) => n.text);
}
