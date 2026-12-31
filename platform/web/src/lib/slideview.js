// Opens the student's file for viewing and turns a rectangle on the page into its text, or a small picture when there is none.
import * as pdfjs from "pdfjs-dist";
export { lineAt, textIn } from "./slidegeom.js";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** { pages, draw(canvas, n, width) → { items }, close() } for a PDF or for photos of the lecture. */
export async function openSlides(files) {
  if (files[0].type.startsWith("image/")) {
    return { pages: files.length, close() {}, async draw(canvas, n, width) {
      const bmp = await createImageBitmap(files[n - 1]);
      const k = Math.min(1, (width * (devicePixelRatio || 1)) / bmp.width);
      canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
      canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height); bmp.close();
      return { items: [] };
    } };
  }
  const doc = await pdfjs.getDocument({ data: await files[0].arrayBuffer(), isEvalSupported: false }).promise;
  let task = null;
  return { pages: doc.numPages, close: () => doc.destroy(), async draw(canvas, n, width) {
    task?.cancel();
    const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
    const view = page.getViewport({ scale: Math.min(3, (width * Math.min(2, devicePixelRatio || 1)) / base.width) });
    canvas.width = Math.round(view.width); canvas.height = Math.round(view.height);
    const mine = task = page.render({ canvasContext: canvas.getContext("2d"), viewport: view });
    await mine.promise;
    const { items } = await page.getTextContent();
    // Boxes as fractions of the page, so they don't depend on the size it is shown at.
    return { items: items.filter((i) => i.str?.trim()).map((i) => {
      const m = pdfjs.Util.transform(view.transform, i.transform), h = Math.hypot(m[2], m[3]) || 1;
      return { str: i.str, rtl: i.dir === "rtl", x: m[4] / view.width, y: (m[5] - h) / view.height, w: (i.width * view.scale) / view.width, h: (h * 1.2) / view.height };
    }) };
  } };
}

export function cropOf(canvas, r) {
  const w = r.w * canvas.width, h = r.h * canvas.height, k = Math.min(2, 1200 / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(canvas, r.x * canvas.width, r.y * canvas.height, w, h, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
