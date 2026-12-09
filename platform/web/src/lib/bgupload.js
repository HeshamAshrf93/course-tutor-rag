// Uploads run here, outside any page, so they keep going while the student browses Mo3ed.
// (Closing or reloading the tab still stops them; the browser warns before that.)
import { errorText } from "./api.js";
import { t } from "./i18n.js";
import { uploadLecture } from "./upload.js";

const jobs = new Map();        // jobId -> { id, subjectId, title, n, total, p, docId, state: reading|done|error, message, early, startedOn }
const subs = new Set();
let seq = 0;
const emit = () => { const snap = new Map([...jobs].map(([k, v]) => [k, { ...v }])); subs.forEach((f) => f(snap)); };
const running = () => [...jobs.values()].some((j) => j.state === "reading");

addEventListener("beforeunload", (e) => { if (running()) { e.preventDefault(); e.returnValue = ""; } });

export const bg = {
  subscribe(f) { subs.add(f); f(new Map(jobs)); return () => { subs.delete(f); }; },
  running,
  dismiss(id) { jobs.delete(id); emit(); },
  /** Starts reading and saving a lecture/book. onOpen(docId) is called once, early for slow books or when done. */
  start(subjectId, files, { onOpen } = {}) {
    const id = ++seq;
    const name = files.length === 1 ? files[0].name.replace(/\.pdf$/i, "") : t("up.n_photos", { n: files.length });
    const job = { id, subjectId, title: name, n: 0, total: 0, p: 0, docId: null, state: "reading", message: "", early: false, startedOn: location.hash };
    jobs.set(id, job); emit();
    let opened = false;
    const open = (docId) => { job.docId = docId; emit(); if (!opened) { opened = true; onOpen?.(docId, job); } };
    uploadLecture(subjectId, files, (p, n, total) => { job.p = p; if (total) { job.n = n; job.total = total; } emit(); }, (earlyId) => { job.early = true; open(earlyId); })
      .then(({ id: docId, parsed }) => {
        job.state = "done"; job.p = 1;
        const notes = [];
        if (parsed?.skippedOcr) notes.push(t("up.skipped_ocr", { n: parsed.skippedOcr, max: parsed.ocrPages }));
        else if (parsed?.weakPages?.length) notes.push(t("subj.weak", { n: parsed.weakPages.length, pages: parsed.weakPages.slice(0, 10).join("، ") }));
        job.message = notes.join(" ");
        open(docId);
        emit();
        if (!job.message) setTimeout(() => { if (jobs.get(id)?.state === "done") bg.dismiss(id); }, 8000);
      })
      .catch((e) => { job.state = "error"; job.message = errorText(e); emit(); });
    return id;
  },
};
