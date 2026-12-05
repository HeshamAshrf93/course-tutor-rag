// Copies the OCR engine and language data into public/ so the site serves them itself (no third-party CDN).
import { cpSync, mkdirSync } from "node:fs";
const out = "public/tesseract";
mkdirSync(`${out}/lang`, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const f of ["tesseract-core-simd-lstm.wasm.js", "tesseract-core-lstm.wasm.js"]) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/${f}`);
for (const l of ["eng", "ara"]) cpSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `${out}/lang/${l}.traineddata.gz`);
console.log("OCR files copied to", out);
