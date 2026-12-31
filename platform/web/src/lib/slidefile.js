// Keeps the lecture file on the student's own device (IndexedDB) so he can see his slides beside the explanation.
// It is never uploaded. Signing out removes every file, for shared computers.
const MAX = 80 * 1024 * 1024;
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open("mo3ed-slides", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store(mode, act) {
  const db = await open();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction("files", mode), req = act(tx.objectStore("files"));
      tx.oncomplete = () => ok(req?.result); tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}
/** Every call is best effort: with storage blocked or full, the student picks the file again. */
const quiet = (p) => p.catch(() => null);
export const slideFile = {
  put(docId, files) {
    const list = files[0]?.type.startsWith("image/") ? files.filter((f) => f.type.startsWith("image/")).slice(0, 40) : files.slice(0, 1);
    if (!list.length || list.reduce((n, f) => n + f.size, 0) > MAX) return Promise.resolve(null);
    return quiet(store("readwrite", (s) => s.put(list, docId)));
  },
  get: (docId) => quiet(store("readonly", (s) => s.get(docId))),
  remove: (docId) => quiet(store("readwrite", (s) => s.delete(docId))),
  clear: () => quiet(store("readwrite", (s) => s.clear())),
};
