import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_BYTES = 30 * 1024 * 1024;
export const MAX_PAGES = 400;
const SECTION_CHARS = 5500;
const SECTION_PAGES = 4;

/**
 * Reads a PDF in the student's browser (the file itself never leaves the device)
 * and splits the text into sections of a few pages each.
 */
export async function readPdf(file, onProgress = () => {}) {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) throw new Error("not_pdf");
  if (file.size > MAX_BYTES) throw new Error("too_big");
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  if (doc.numPages > MAX_PAGES) throw new Error("too_many_pages");

  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) text += item.str + (item.hasEOL ? "\n" : " ");
    text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    pages.push(text);
    onProgress(n / doc.numPages);
  }
  await doc.destroy();

  const weakPages = pages.map((t, i) => (t.length < 40 ? i + 1 : 0)).filter(Boolean);
  const sections = [];
  let buf = "", from = 0, last = 0;
  const flush = () => {
    if (buf.trim()) sections.push({ idx: sections.length, page_from: from, page_to: last, body: buf.trim().slice(0, 9000) });
    buf = ""; from = 0;
  };
  pages.forEach((text, i) => {
    const n = i + 1;
    if (text.length < 40) return;
    if (buf && (buf.length + text.length > SECTION_CHARS || n - from >= SECTION_PAGES)) flush();
    if (!from) from = n;
    buf += (buf ? "\n\n" : "") + text;
    last = n;
  });
  flush();

  if (sections.length === 0) throw new Error("no_text");
  return { pageCount: doc.numPages, weakPages, sections: sections.slice(0, 200) };
}
