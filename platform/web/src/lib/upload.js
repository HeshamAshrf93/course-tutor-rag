// Reads chosen lecture files (one PDF, or several photos = one lecture) and saves them into a subject.
import { api } from "./api.js";
import { t } from "./i18n.js";

export const isImages = (files) => files.length > 0 && files.every((f) => f.type.startsWith("image/"));

export async function uploadLecture(subjectId, fileList, onProgress = () => {}) {
  const files = [...(fileList ?? [])];
  const { readPdf, readImages } = await import("./pdf.js");
  const images = isImages(files);
  const parsed = images ? await readImages(files, onProgress) : await readPdf(files[0], onProgress);
  const title = images ? t("subj.photos_title", { date: new Date().toLocaleDateString("ar-EG") }) : files[0].name.replace(/\.pdf$/i, "");
  const id = await api.createDocument(subjectId, title, parsed);
  return { id, parsed };
}
