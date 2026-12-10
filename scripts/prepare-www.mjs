// Dopo `vite build` in modalità mobile, trova i file web statici e li copia in ./www
// (la cartella che Capacitor mette dentro l'app).
import { cpSync, existsSync, readdirSync, rmSync, copyFileSync, statSync } from "node:fs";
import { join } from "node:path";

const candidates = [".output/public", "dist/client", "dist"];
const out = "www";

const hasHtml = (dir) =>
  existsSync(join(dir, "index.html")) || existsSync(join(dir, "_shell.html"));

const src = candidates.find((d) => existsSync(d) && hasHtml(d));

if (!src) {
  console.error("\nERRORE: non trovo i file web generati dalla build.");
  console.error("Cartelle controllate:", candidates.join(", "));
  for (const d of [".output", "dist"]) {
    if (existsSync(d)) {
      console.error(`\nContenuto di ${d}:`);
      for (const f of readdirSync(d)) {
        console.error("  -", f, statSync(join(d, f)).isDirectory() ? "(cartella)" : "");
      }
    }
  }
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });

if (!existsSync(join(out, "index.html"))) {
  copyFileSync(join(out, "_shell.html"), join(out, "index.html"));
}

console.log(`OK: file web copiati da "${src}" a "${out}/"`);
