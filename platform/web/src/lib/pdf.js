import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_BYTES = 200 * 1024 * 1024;
export const MAX_PAGES = 2000;
export const MAX_OCR_PAGES = 80;          // photographed pages read per upload (on-device OCR is ~1–2 s a page)
const SECTION_CHARS = 5500;
const SECTION_PAGES = 4;

/**
 * Reads a PDF in the student's browser (the file itself never leaves the device)
 * and splits the text into sections of a few pages each.
 */
export async function readPdf(file, onProgress = () => {}) {
  if (file.type?.startsWith("image/")) throw new Error("not_pdf");
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) throw new Error("not_pdf");
  if (file.size > MAX_BYTES) throw new Error("too_big");
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  if (doc.numPages > MAX_PAGES) throw new Error("too_many_pages");

  const chapters = await readChapters(doc);
  const pages = [];
  let reader = null, ocrPages = 0, skipped = 0;
  // Text pages are read 8 at a time (the PDF worker handles them in parallel); photographed pages one by one.
  const textOf = async (n) => {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) text += item.str + (item.hasEOL ? "\n" : " ");
    return { page, text: text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() };
  };
  const BATCH = 8;
  for (let start = 1; start <= doc.numPages; start += BATCH) {
    const batch = await Promise.all(Array.from({ length: Math.min(BATCH, doc.numPages - start + 1) }, (_, k) => textOf(start + k)));
    for (let k = 0; k < batch.length; k++) {
      let { page, text } = batch[k];
      if (text.length < 40 && ocrPages >= MAX_OCR_PAGES) skipped++;
      else if (text.length < 40) {
        // A photographed/scanned page: render it and read the picture.
        const { pageReader, toCanvas } = await import("./ocr.js");
        reader ??= pageReader();
        const vp = page.getViewport({ scale: 1 });
        const scale = Math.min(2.5, 1600 / Math.max(vp.width, vp.height));
        const view = page.getViewport({ scale });
        const c = document.createElement("canvas");
        c.width = Math.round(view.width); c.height = Math.round(view.height);
        const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: ctx, viewport: view }).promise;
        text = (await reader(toCanvas(c, c.width, c.height))).text;
        ocrPages++;
      }
      pages.push(text);
      page.cleanup();
    }
    const done = start + batch.length - 1;
    onProgress(done / doc.numPages, done, doc.numPages);
    await new Promise((r) => setTimeout(r, 0));   // keep the page responsive on long books
  }
  const numPages = doc.numPages;
  await doc.destroy();
  if (reader) (await import("./ocr.js")).stopOcr();
  return { ...toSections(pages, chapters), pageCount: numPages, ocrPages, skippedOcr: skipped };
}

/** Top-level chapters from the PDF's table of contents: [{ title, page }] sorted by page (empty if none). */
async function readChapters(doc) {
  try {
    const outline = await doc.getOutline();
    if (!outline?.length) return [];
    const out = [];
    for (const item of outline.slice(0, 300)) {
      let dest = item.dest;
      if (typeof dest === "string") dest = await doc.getDestination(dest);
      if (!Array.isArray(dest) || !dest[0]) continue;
      const page = (await doc.getPageIndex(dest[0])) + 1;
      const title = String(item.title || "").replace(/\s+/g, " ").trim().slice(0, 160);
      if (title) out.push({ title, page });
    }
    return out.sort((a, b) => a.page - b.page);
  } catch { return []; }
}

/** Photos of a lecture/sheet (one per page) read into the same sections as a PDF. */
export async function readImages(files, onProgress = () => {}) {
  const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, 40);
  if (!list.length) throw new Error("not_pdf");
  if (list.some((f) => f.size > 15 * 1024 * 1024)) throw new Error("too_big");
  const { pageReader, fileToCanvas, stopOcr } = await import("./ocr.js");
  const reader = pageReader();
  const pages = [];
  for (let i = 0; i < list.length; i++) {
    pages.push((await reader(await fileToCanvas(list[i]))).text);
    onProgress((i + 1) / list.length);
  }
  await stopOcr();
  return { ...toSections(pages), pageCount: list.length, ocrPages: list.length };
}

function toSections(pages, chapters = []) {
  const chapterOf = (n) => { let c = null; for (const x of chapters) { if (x.page <= n) c = x.title; else break; } return c; };

  const weakPages = pages.map((t, i) => (t.length < 40 ? i + 1 : 0)).filter(Boolean);
  const sections = [];
  let buf = "", from = 0, last = 0;
  const flush = () => {
    if (buf.trim()) sections.push({ idx: sections.length, page_from: from, page_to: last, chapter: chapterOf(from), body: buf.trim().slice(0, 9000) });
    buf = ""; from = 0;
  };
  pages.forEach((text, i) => {
    const n = i + 1;
    if (text.length < 40) return;
    const newChapter = buf && chapters.some((c) => c.page === n);           // never mix two chapters in one part
    if (buf && (newChapter || buf.length + text.length > SECTION_CHARS || n - from >= SECTION_PAGES)) flush();
    if (!from) from = n;
    buf += (buf ? "\n\n" : "") + text;
    last = n;
  });
  flush();

  if (sections.length === 0) throw new Error("no_text");
  return { weakPages, sections: sections.slice(0, 1200) };
}
