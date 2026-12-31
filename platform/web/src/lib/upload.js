// Reads chosen lecture files (one PDF, or several photos = one lecture) and saves them into a subject.
// Slow books (photographed pages) open after the first pages; the rest keeps reading in the background.
import { api } from "./api.js";
import { t } from "./i18n.js";
import { slideFile } from "./slidefile.js";

export const isImages = (files) => files.length > 0 && files.every((f) => f.type.startsWith("image/"));

export async function uploadLecture(subjectId, fileList, onProgress = () => {}, onEarly = null) {
  const done = await read(subjectId, fileList, onProgress, onEarly);
  slideFile.put(done.id, [...fileList]);   // stays on this device, for the slide beside the lesson
  return done;
}

async function read(subjectId, fileList, onProgress, onEarly) {
  const files = [...(fileList ?? [])];
  const { readPdf, readImages } = await import("./pdf.js");
  const images = isImages(files);
  const title = images ? t("subj.photos_title", { date: new Date().toLocaleDateString("ar-EG") }) : files[0].name.replace(/\.pdf$/i, "");
  if (images) {
    const parsed = await readImages(files, onProgress);
    return { id: await api.createDocument(subjectId, title, parsed), parsed };
  }

  let earlyId = null;
  const run = readPdf(files[0], onProgress, {
    onHead: onEarly && (async (head) => {
      earlyId = await api.createDocument(subjectId, title, head);
      onEarly(earlyId);
    }),
  });
  if (!onEarly) { const parsed = await run; return { id: await api.createDocument(subjectId, title, parsed), parsed }; }

  try {
    const parsed = await run;
    if (!parsed.early) return { id: await api.createDocument(subjectId, title, parsed), parsed };
    await api.addSections(earlyId, parsed.tail);
    return { id: earlyId, parsed, early: true };
  } catch (e) {
    throw e;
  }
}
