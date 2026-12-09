// The voice clips (Hesham's cloned voice) are not in the public repo. Before a CI deploy, copy them from the
// site that is live now, so the new deploy keeps them. Fails if any clip can't be fetched.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SITE = process.env.VOICE_SOURCE || "https://mo3ed.abp-ai.org";
const dir = new URL("../public/voice/", import.meta.url);
mkdirSync(dir, { recursive: true });
const names = readFileSync(new URL("./voice-files.txt", import.meta.url), "utf8").split(/\s+/).filter(Boolean);
let missing = 0;
for (const n of names) {
  const file = new URL(`${n}.mp3`, dir);
  if (existsSync(file)) continue;
  const res = await fetch(`${SITE}/voice/${n}.mp3`);
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.includes("audio")) { console.error(`missing ${n}.mp3 (${res.status} ${type})`); missing++; continue; }
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
if (missing) { console.error(`${missing} voice clips missing`); process.exit(1); }
console.log(`voice clips ready: ${names.length}`);
