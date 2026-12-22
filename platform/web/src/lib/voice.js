import { speech } from "./speech.js";

// Fixed phrases recorded in Hesham's cloned voice (files in /public/voice).
const PHRASES = {
  lessonStart: ["LS-01-a", "LS-01-b"],
  beforeCheck: ["QZ-01-a", "QZ-01-b"],
  correct: ["QZ-02-a", "QZ-02-b", "QZ-02-c"],
  wrong: ["QZ-04-a", "QZ-04-b"],
  lessonEnd: ["LS-05-a"],
  notFound: ["SY-01-a"],
  board: ["EX-01-a", "EX-01-b"],
};

let ctx, analyser, audio, data;
let muted = false;
try { muted = localStorage.getItem("mo3ed.muted") === "1"; } catch { /* storage unavailable */ }

export const voice = {
  get muted() { return muted; },
  setMuted(m) {
    muted = m;
    try { localStorage.setItem("mo3ed.muted", m ? "1" : "0"); } catch { /* ignore */ }
    if (m) { audio?.pause(); speech.stop(); }
  },
  /** Plays a random variant of a fixed phrase. Resolves when it ends (or right away if muted/failed). */
  play(kind) {
    speech.stop();   // never talk over the lesson
    if (muted || !PHRASES[kind]) return Promise.resolve();
    const list = PHRASES[kind];
    const id = list[Math.floor(Math.random() * list.length)];
    try {
      if (!audio) {
        audio = new Audio();
        audio.preload = "auto";
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const src = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        data = new Uint8Array(analyser.fftSize);
        src.connect(analyser); analyser.connect(ctx.destination);
      }
      ctx.resume?.();
      audio.pause();
      audio.src = `/voice/${id}.mp3`;
      return new Promise((resolve) => {
        audio.onended = audio.onerror = () => resolve();
        audio.play().catch(() => resolve());
      });
    } catch {
      return Promise.resolve();
    }
  },
  /** Reads lesson text aloud. Returns false when muted or this browser has no Arabic voice. */
  read(parts, on) {
    if (muted) return false;
    audio?.pause();
    return speech.speak(parts, on);
  },
  stop() { audio?.pause(); speech.stop(); },
  /** 0..1 loudness of what is playing now, used to move the avatar's mouth. */
  level() {
    if (speech.speaking()) return 0.35 + 0.25 * Math.sin(performance.now() / 130);   // the browser gives no loudness for speech
    if (!analyser || !audio || audio.paused) return 0;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
    return Math.min(1, Math.sqrt(sum / data.length) * 4);
  },
};
