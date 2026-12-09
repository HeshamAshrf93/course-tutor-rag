// Builds an iCalendar (RFC 5545) feed. Times are written in UTC (…Z) so Cairo's daylight saving is handled by the
// calendar app, not by us.

export type IcsEvent = {
  uid: string; title: string; description?: string; url?: string;
  allDay?: string;                  // YYYY-MM-DD for all-day events
  start?: Date; minutes?: number;   // timed events
  alarmMinutes?: number;            // reminder before the start (Apple/Outlook honour it; Google uses its own settings)
};

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const ymd = (s: string) => s.replace(/-/g, "");
const nextDay = (s: string) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

/** Lines longer than 75 bytes are folded (continuation lines start with a space), without splitting a UTF-8 character. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "", bytes = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = " "; bytes = 1; limit = 75; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

/** Cairo wall-clock time (date + hour + minute) → the real instant. */
export function cairoTime(day: string, hour: number, minute = 0): Date {
  const guess = new Date(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(guess).reduce((m: Record<string, string>, p) => (m[p.type] = p.value, m), {});
  const asCairo = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
  return new Date(guess.getTime() - (asCairo - guess.getTime()));
}

export function buildIcs(name: string, events: IcsEvent[], now = new Date()): string {
  const L: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mo3ed//Study plan//AR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(name)}`, "X-WR-TIMEZONE:Africa/Cairo", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const e of events) {
    L.push("BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${utc(now)}`);
    if (e.allDay) L.push(`DTSTART;VALUE=DATE:${ymd(e.allDay)}`, `DTEND;VALUE=DATE:${ymd(nextDay(e.allDay))}`);
    else if (e.start) L.push(`DTSTART:${utc(e.start)}`, `DTEND:${utc(new Date(e.start.getTime() + (e.minutes ?? 30) * 60000))}`);
    L.push(`SUMMARY:${esc(e.title)}`);
    if (e.description) L.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.url) L.push(`URL:${e.url}`);
    if (e.alarmMinutes != null) L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.alarmMinutes}M`, "END:VALARM");
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}
