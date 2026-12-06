// Reading photographed pages. First on the student's device (Tesseract, free, the image stays local);
// pages it can't read well go to Mo3ed's vision model (costs a little, so capped per upload).
import { api } from "./api.js";

const MAX_SIDE = 1600;
const OCR_SIDE = 1400;            // enough for lecture text, and noticeably faster than full size
const VISION_PER_UPLOAD = 15;
let schedP = null;
// Several OCR workers read pages in parallel (one per spare CPU core, up to 4).
export const OCR_WORKERS = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));

let ocrBroken = false;                     // on-device OCR couldn't start (old browser, blocked WebAssembly): don't wait again
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("ocr_timeout")), ms))]);

async function worker() {
  if (ocrBroken) throw new Error("ocr_unavailable");
  if (!schedP) {
    // Engine and language data are served by Mo3ed itself (copied to /tesseract at build time).
    schedP = import("tesseract.js").then(async ({ createWorker, createScheduler }) => {
      const sched = createScheduler();
      const opts = { workerPath: "/tesseract/worker.min.js", corePath: "/tesseract", langPath: "/tesseract/lang", workerBlobURL: false };
      const first = await createWorker(["eng", "ara"], 1, opts);        // load the language data once, then the rest from cache
      sched.addWorker(first);
      await Promise.all(Array.from({ length: OCR_WORKERS - 1 }, async () => sched.addWorker(await createWorker(["eng", "ara"], 1, opts))));
      return sched;
    });
    schedP = withTimeout(schedP, 90_000).catch((e) => { ocrBroken = true; schedP = null; console.error("ocr_start_failed", e); throw e; });
  }
  return schedP;
}

/** Draws any image source onto a canvas no larger than MAX_SIDE on its long side. */
export function toCanvas(src, w, h, side = MAX_SIDE) {
  const k = Math.min(1, side / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** JPEG data URL small enough for the vision endpoint. */
export function toDataUrl(canvas) {
  for (const q of [0.8, 0.65, 0.5]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length < 2_700_000) return url;
  }
  const small = document.createElement("canvas");
  small.width = Math.round(canvas.width * 0.6); small.height = Math.round(canvas.height * 0.6);
  small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height);
  return small.toDataURL("image/jpeg", 0.6);
}

export async function fileToCanvas(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const c = toCanvas(bmp, bmp.width, bmp.height);
  bmp.close?.();
  return c;
}

/** Creates a page reader that remembers how many pages it already sent to the vision model. */
export function pageReader() {
  let sent = 0;
  return async function readCanvas(canvas) {
    let text = "", conf = 0;
    try {
      const w = await worker();
      const small = canvas.width > OCR_SIDE || canvas.height > OCR_SIDE ? toCanvas(canvas, canvas.width, canvas.height, OCR_SIDE) : canvas;
      const { data } = await withTimeout(w.addJob("recognize", small), 120_000);
      text = (data.text || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      conf = data.confidence || 0;
    } catch { /* fall through to vision */ }
    if ((conf < 65 || text.length < 60) && sent < VISION_PER_UPLOAD) {
      sent++;
      try { const v = await api.ocrImage(toDataUrl(canvas)); if (v && v.length > text.length / 2) return { text: v, via: "vision" }; }
      catch { /* keep the on-device text */ }
    }
    return { text, via: "device" };
  };
}

export async function stopOcr() {
  if (schedP) { const s = await schedP.catch(() => null); schedP = null; await s?.terminate(); }
}
