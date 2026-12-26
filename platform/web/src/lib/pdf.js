import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_BYTES = 200 * 1024 * 1024;
export const MAX_PAGES = 2000;
const HEAD_PAGES = 12;
const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
export const MAX_OCR_PAGES = TOUCH ? 60 : 300;   // photographed pages read per upload (phones are slower and run hot)
const SECTION_CHARS = 5500;
const SECTION_PAGES = 4;       // a part closes after this many pages once it has enough text...
const SECTION_MIN_CHARS = 3500; // ...so slides with a few words each are explained together, not slide by slide
const SECTION_MAX_PAGES = 12;

/**
 * Reads a PDF in the student's browser (the file itself never leaves the device)
 * and splits the text into sections of a few pages each.
 */
export async function readPdf(file, onProgress = () => {}, { onHead } = {}) {
  const t0 = performance.now();
  let head = null;                         // { pages, sections } handed out early when reading is slow (scanned books)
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
    // Photographed pages of this batch are rendered one by one, then read in parallel by the OCR workers.
    const texts = await Promise.all(batch.map(async ({ page, text }) => {
      if (text.length >= 40) return text;
      if (ocrPages >= MAX_OCR_PAGES) { skipped++; return text; }
      ocrPages++;
      const { pageReader, toCanvas } = await import("./ocr.js");
      reader ??= pageReader();
      const vp = page.getViewport({ scale: 1 });
      const scale = Math.min(2.5, 1600 / Math.max(vp.width, vp.height));
      const view = page.getViewport({ scale });
      const c = document.createElement("canvas");
      c.width = Math.round(view.width); c.height = Math.round(view.height);
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: view }).promise;
      return (await reader(toCanvas(c, c.width, c.height))).text;
    }));
    batch.forEach(({ page }, k) => { pages.push(texts[k]); page.cleanup(); });
    const done = start + batch.length - 1;
    onProgress(done / doc.numPages, done, doc.numPages);
    // Slow book (photographed pages): let the student start on the first pages while the rest is read.
    if (onHead && !head && done >= HEAD_PAGES && done < doc.numPages && performance.now() - t0 > 8000) {
      try {
        const first = toSections(pages, chapters);
        head = { pages: pages.length, sections: first.sections.length };
        await onHead({ ...first, pageCount: doc.numPages });
      } catch { /* no readable text yet: keep going */ }
    }
    await new Promise((r) => setTimeout(r, 0));   // keep the page responsive on long books
  }
  const numPages = doc.numPages;
  await doc.destroy();
  if (reader) (await import("./ocr.js")).stopOcr();
  if (head) {
    const tail = toSections(pages.slice(head.pages), chapters, head.pages, head.sections, false);
    return { tail: tail.sections, weakPages: tail.weakPages, pageCount: numPages, ocrPages, skippedOcr: skipped, early: true };
  }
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

function toSections(pages, chapters = [], offset = 0, idxStart = 0, requireText = true) {
  const chapterOf = (n) => { let c = null; for (const x of chapters) { if (x.page <= n) c = x.title; else break; } return c; };

  const weakPages = pages.map((t, i) => (t.length < 40 ? i + 1 + offset : 0)).filter(Boolean);
  const sections = [];
  let buf = "", from = 0, last = 0;
  const flush = () => {
    if (buf.trim()) sections.push({ idx: idxStart + sections.length, page_from: from, page_to: last, chapter: chapterOf(from), body: buf.trim().slice(0, 9000) });
    buf = ""; from = 0;
  };
  pages.forEach((text, i) => {
    const n = i + 1 + offset;
    if (text.length < 40) return;
    const newChapter = buf && chapters.some((c) => c.page === n);           // never mix two chapters in one part
    if (buf && (newChapter || buf.length + text.length > SECTION_CHARS || n - from >= SECTION_MAX_PAGES || (n - from >= SECTION_PAGES && buf.length >= SECTION_MIN_CHARS))) flush();
    if (!from) from = n;
    buf += (buf ? "\n\n" : "") + text;
    last = n;
  });
  flush();

  if (sections.length === 0 && requireText) throw new Error("no_text");
  return { weakPages, sections: sections.slice(0, Math.max(0, 1200 - idxStart)) };
}
