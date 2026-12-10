// Crea docs/privacy/index.html dagli stessi testi dell'app (src/lib/info-content.ts).
// Uso: npx jiti scripts/make-privacy-page.ts
import { writeFileSync } from "node:fs";
import { infoTexts } from "../src/lib/info-content";
import { APP_NAME, CONTACT_EMAIL } from "../src/lib/app-info";

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(
      new RegExp(CONTACT_EMAIL.replace(".", "\\."), "g"),
      `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`,
    );

function block(lang: "it" | "en", heading: string) {
  const t = infoTexts(lang);
  const secs = t.privacy
    .map((s) => `<h2>${esc(s.title)}</h2>\n${s.body.map((p) => `<p>${esc(p)}</p>`).join("\n")}`)
    .join("\n");
  return `<section lang="${lang}" id="${lang}">\n<h1>${heading}</h1>\n<p class="upd">${esc(t.privacyUpdated)}</p>\n${secs}\n</section>`;
}

const html = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${APP_NAME} – Informativa privacy / Privacy notice</title>
<style>
  body { font: 17px/1.6 Georgia, "Times New Roman", serif; color: #2a1d14; background: #faf6ef; margin: 0; }
  main { max-width: 42rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
  nav { font: 14px system-ui, sans-serif; margin-bottom: 2rem; }
  nav a { color: #8a3b1e; margin-right: 1rem; }
  h1 { font-size: 1.8rem; margin: 0 0 .25rem; }
  h2 { font: 700 12px system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: #7a6656; margin: 2rem 0 .5rem; }
  p { margin: .4rem 0; }
  .upd { font: 13px system-ui, sans-serif; color: #7a6656; }
  section + section { border-top: 1px solid #e4d9ca; margin-top: 3rem; padding-top: 2rem; }
  a { color: #8a3b1e; }
</style>
</head>
<body>
<main>
<nav><strong>${APP_NAME}</strong> · <a href="#it">Italiano</a><a href="#en">English</a></nav>
${block("it", "Informativa privacy")}
${block("en", "Privacy notice")}
</main>
</body>
</html>
`;
writeFileSync(new URL("../docs/privacy/index.html", import.meta.url), html);
console.log("docs/privacy/index.html");
