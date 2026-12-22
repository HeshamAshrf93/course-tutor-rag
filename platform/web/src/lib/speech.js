/** Reads the lesson aloud with the browser's own Arabic voice (free, nothing leaves our server).
 *  Edge ships natural Egyptian voices; other browsers depend on the voices installed on the device,
 *  so callers must handle `available() === false`. */
const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
let voices = [], run = 0, speaking = false;
const listeners = new Set();

function refresh() { voices = synth?.getVoices?.() ?? []; listeners.forEach((f) => f()); }
if (synth) { refresh(); synth.addEventListener?.("voiceschanged", refresh); }

function best() {
  const ar = voices.filter((v) => /^ar\b/i.test(v.lang.replace("_", "-")));
  const score = (v) => (/^ar[-_]EG/i.test(v.lang) ? 4 : 0) + (/natural|online/i.test(v.name) ? 2 : 0) + (/shakir/i.test(v.name) ? 1 : 0);
  return ar.sort((a, b) => score(b) - score(a))[0] ?? null;
}

// Long utterances get cut off in Chrome, so read sentence by sentence. A dot or "!" inside code or a number
// (s.push, 3.5, a != b) is not the end of a sentence: it only ends one before a space or the end of the text.
export const sentences = (text) => (text.match(/(?:[^.!?\u061F\u061B\n]|[.!?](?![\s.!?]|$))+[.!?\u061F\u061B]*/g) ?? [text]).map((x) => x.trim()).filter(Boolean);

export const speech = {
  available: () => !!best(),
  speaking: () => speaking,
  onVoices(f) { listeners.add(f); return () => listeners.delete(f); },
  /** parts: [{ key, text }]. onPart(key) fires as each part starts; onEnd fires only if it was not interrupted. */
  speak(parts, { onPart, onEnd } = {}) {
    this.stop();
    const v = best();
    if (!synth || !v) return false;
    const id = run;
    const queue = parts.flatMap((p) => sentences(p.text).map((text) => ({ key: p.key, text })));
    const nextOne = () => {
      if (id !== run) return;
      const item = queue.shift();
      if (!item) { speaking = false; onEnd?.(); return; }
      const u = new SpeechSynthesisUtterance(item.text);
      u.voice = v; u.lang = v.lang;
      u.onstart = () => { if (id === run) onPart?.(item.key); };
      u.onend = nextOne;
      u.onerror = () => { if (id === run) { queue.length = 0; nextOne(); } };
      this._u = u;   // keep a reference: Chrome drops events of collected utterances
      synth.speak(u);
    };
    speaking = true;
    nextOne();
    return true;
  },
  stop() { run++; speaking = false; synth?.cancel(); },
};
