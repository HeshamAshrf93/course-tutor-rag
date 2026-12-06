// Books still being read after the student was already sent to the first pages.
const jobs = new Map();                  // docId -> { title, n, total, done, error }
const subs = new Set();
const emit = () => subs.forEach((f) => f(new Map(jobs)));
export const bg = {
  start(id, title, total) { jobs.set(id, { title, n: 0, total, done: false, error: null }); emit(); },
  progress(id, n, total) { const j = jobs.get(id); if (j) { j.n = n; j.total = total; emit(); } },
  finish(id, error = null) { const j = jobs.get(id); if (j) { j.done = true; j.error = error; emit(); setTimeout(() => { jobs.delete(id); emit(); }, error ? 15000 : 6000); } },
  subscribe(f) { subs.add(f); f(new Map(jobs)); return () => subs.delete(f); },
  running: () => [...jobs.values()].some((j) => !j.done),
};
