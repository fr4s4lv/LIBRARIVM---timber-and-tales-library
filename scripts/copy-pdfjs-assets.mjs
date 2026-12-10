// Copies the pdf.js support files (image decoders, fonts, CMaps) into public/pdfjs so the reader
// can show photos in PDFs that use JPEG 2000 / JBIG2 and render text that uses non-embedded fonts.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

const src = "node_modules/pdfjs-dist";
const dest = "public/pdfjs";

if (!existsSync(src)) {
  console.warn("pdfjs-dist non trovato in node_modules: salto la copia delle risorse PDF.");
  process.exit(0);
}

mkdirSync(dest, { recursive: true });
let copied = 0;
for (const dir of ["wasm", "cmaps", "standard_fonts", "iccs"]) {
  const from = `${src}/${dir}`;
  if (!existsSync(from)) {
    console.warn(`  - ${dir}: non presente in questa versione di pdf.js`);
    continue;
  }
  rmSync(`${dest}/${dir}`, { recursive: true, force: true });
  cpSync(from, `${dest}/${dir}`, { recursive: true });
  copied++;
}
console.log(`OK: risorse pdf.js copiate in ${dest} (${copied} cartelle)`);
