// Converts plain documents (TXT, Markdown, HTML, DOCX, RTF) into a small EPUB
// so every format shares the same reader, table of contents and bookmarks.
import { strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import type { ConvertKind } from "./formats";

interface Chapter {
  title: string;
  html: string;
  /** file name in the book (without extension); default c1, c2… */
  file?: string | undefined;
}
interface Converted {
  title: string;
  author: string;
  chapters: Chapter[];
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function decodeText(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder("utf-16be").decode(buf);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

const HEADING_RE =
  /^\s*((capitolo|chapter|chapitre|kapitel|cap[ií]tulo|parte|part|libro|book|prologo|prologue|epilogo|epilogue|introduzione|introduction|prefazione|preface)\b.{0,80}|[IVXLC]{1,7}\.?|\d{1,3}\.)\s*$/i;

function textToChapters(text: string, fallbackTitle: string): Chapter[] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const hasBlankLines = /\n\s*\n/.test(normalized);
  const blocks = (hasBlankLines ? normalized.split(/\n\s*\n/) : normalized.split("\n"))
    .map((b) => b.trim())
    .filter(Boolean);

  const chapters: Chapter[] = [];
  let cur: Chapter | null = null;
  for (const block of blocks) {
    const firstLine = block.split("\n")[0] ?? "";
    if (HEADING_RE.test(firstLine) && firstLine.length < 90) {
      cur = { title: firstLine.trim(), html: `<h2>${esc(firstLine.trim())}</h2>` };
      chapters.push(cur);
      const rest = block.split("\n").slice(1).join(" ").trim();
      if (rest) cur.html += `<p>${esc(rest)}</p>`;
      continue;
    }
    if (!cur) {
      cur = { title: fallbackTitle, html: "" };
      chapters.push(cur);
    }
    cur.html += `<p>${esc(block.replace(/\n/g, " "))}</p>`;
  }
  // very long files without headings: split into readable parts
  if (chapters.length === 1 && blocks.length > 120) {
    const parts: Chapter[] = [];
    for (let i = 0; i < blocks.length; i += 80) {
      const n = parts.length + 1;
      parts.push({
        title: `Parte ${n}`,
        html: blocks
          .slice(i, i + 80)
          .map((b) => `<p>${esc(b.replace(/\n/g, " "))}</p>`)
          .join(""),
      });
    }
    return parts;
  }
  return chapters.length ? chapters : [{ title: fallbackTitle, html: "<p></p>" }];
}

function inlineMd(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
}

function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let html = "";
  let para: string[] = [];
  let list: "ul" | "ol" | null = null;
  const flush = () => {
    if (para.length) html += `<p>${inlineMd(para.join(" "))}</p>`;
    para = [];
  };
  const closeList = () => {
    if (list) html += `</${list}>`;
    list = null;
  };
  for (const line of lines) {
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    const ul = /^\s*[-*+]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    if (h) {
      flush();
      closeList();
      const lvl = (h[1] ?? "#").length;
      html += `<h${lvl}>${inlineMd(h[2] ?? "")}</h${lvl}>`;
    } else if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      if (list !== kind) {
        closeList();
        html += `<${kind}>`;
        list = kind;
      }
      html += `<li>${inlineMd((ul ?? ol)![1] ?? "")}</li>`;
    } else if (quote) {
      flush();
      closeList();
      html += `<blockquote><p>${inlineMd(quote[1] ?? "")}</p></blockquote>`;
    } else if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      flush();
      closeList();
      html += "<hr/>";
    } else if (!line.trim()) {
      flush();
      closeList();
    } else {
      closeList();
      para.push(line.trim());
    }
  }
  flush();
  closeList();
  return html;
}

function htmlToChapters(
  html: string,
  fallbackTitle: string,
): { title: string; author: string; chapters: Chapter[] } {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc
    .querySelectorAll("script, style[data-remove], iframe, object, embed")
    .forEach((n) => n.remove());
  const title = doc.querySelector("title")?.textContent?.trim() || fallbackTitle;
  const author = doc.querySelector('meta[name="author"]')?.getAttribute("content") ?? "";
  const serializer = new XMLSerializer();
  const body = doc.body;
  const splitTag = body.querySelector("h1 ~ h1") ? "H1" : body.querySelector("h2") ? "H2" : "H1";

  const chapters: Chapter[] = [];
  let cur: Chapter | null = null;
  for (const node of Array.from(body.childNodes)) {
    const isHeading = node.nodeType === 1 && (node as Element).tagName === splitTag;
    if (isHeading || !cur) {
      cur = {
        title: isHeading ? (node.textContent ?? "").trim() || fallbackTitle : title,
        html: "",
      };
      chapters.push(cur);
    }
    cur.html += serializer.serializeToString(node);
  }
  const nonEmpty = chapters.filter(
    (c) => c.html.replace(/<[^>]+>|\s/g, "").length > 0 || /<img/i.test(c.html),
  );
  return { title, author, chapters: nonEmpty.length ? nonEmpty : [{ title, html: "<p></p>" }] };
}

function rtfToText(rtf: string): string {
  let out = "";
  let depth = 0;
  const skipAt: number[] = [];
  const DESTS =
    /^(fonttbl|colortbl|stylesheet|info|pict|header|footer|footnote|object|themedata|datastore|latentstyles|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|mmathPr)$/;
  for (let i = 0; i < rtf.length; i++) {
    const c = rtf[i];
    if (c === "{") {
      depth++;
      continue;
    }
    if (c === "}") {
      if (skipAt.length && skipAt[skipAt.length - 1] === depth) skipAt.pop();
      depth--;
      continue;
    }
    const skipping = skipAt.length > 0;
    if (c === "\\") {
      const next = rtf[i + 1];
      if (next === "\\" || next === "{" || next === "}") {
        if (!skipping) out += next;
        i++;
        continue;
      }
      if (next === "'") {
        if (!skipping) out += String.fromCharCode(parseInt(rtf.substr(i + 2, 2), 16));
        i += 3;
        continue;
      }
      if (next === "*") {
        skipAt.push(depth);
        i++;
        continue;
      }
      const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i + 1, i + 40));
      if (m) {
        const word = m[1] ?? "";
        i += m[0].length;
        if (DESTS.test(word)) skipAt.push(depth);
        else if (!skipping) {
          if (word === "par" || word === "line") out += "\n\n";
          else if (word === "tab") out += "\t";
          else if (word === "u" && m[2]) {
            const code = parseInt(m[2], 10);
            out += String.fromCharCode(code < 0 ? code + 65536 : code);
            if (rtf[i + 1] === "?") i++;
          }
        }
        continue;
      }
      continue;
    }
    if (!skipping && c !== "\n" && c !== "\r") out += c;
  }
  return out;
}

export function buildEpub({ title, author, chapters }: Converted, lang = "it", css?: string): Blob {
  const uid = "urn:uuid:" + crypto.randomUUID();
  const files: Zippable = {};
  files["mimetype"] = [strToU8("application/epub+zip"), { level: 0 }];
  files["META-INF/container.xml"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  const manifest: string[] = [];
  const spine: string[] = [];
  const navItems: string[] = [];
  chapters.forEach((ch, i) => {
    const id = `c${i + 1}`;
    const href = `${ch.file ?? id}.xhtml`;
    const style = css ? `<link rel="stylesheet" type="text/css" href="style.css"/>` : "";
    files[`OEBPS/${href}`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}"><head><meta charset="utf-8"/><title>${esc(ch.title)}</title>${style}</head><body>${ch.html}</body></html>`,
    );
    manifest.push(`<item id="${id}" href="${href}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="${id}"/>`);
    navItems.push(`<li><a href="${href}">${esc(ch.title)}</a></li>`);
  });
  if (css) {
    files["OEBPS/style.css"] = strToU8(css);
    manifest.push(`<item id="css" href="style.css" media-type="text/css"/>`);
  }
  files["OEBPS/nav.xhtml"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Indice</title></head><body><nav epub:type="toc"><h1>Indice</h1><ol>${navItems.join("")}</ol></nav></body></html>`,
  );
  files["OEBPS/content.opf"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${uid}</dc:identifier><dc:title>${esc(title)}</dc:title>${author ? `<dc:creator>${esc(author)}</dc:creator>` : ""}<dc:language>${lang}</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${manifest.join("")}</manifest><spine>${spine.join("")}</spine></package>`,
  );
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped.buffer as ArrayBuffer], { type: "application/epub+zip" });
}

/** OpenDocument text (.odt): paragraphs, headings, lists, tables, bold / italic / underline. */
function odtToHtml(content: string, meta: string): { html: string; title: string; author: string } {
  const parse = (x: string) => new DOMParser().parseFromString(x, "application/xml");
  const doc = parse(content);
  const NS_TEXT = "urn:oasis:names:tc:opendocument:xmlns:text:1.0";
  const NS_STYLE = "urn:oasis:names:tc:opendocument:xmlns:style:1.0";
  const NS_FO = "urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0";
  const NS_TABLE = "urn:oasis:names:tc:opendocument:xmlns:table:1.0";
  const NS_OFFICE = "urn:oasis:names:tc:opendocument:xmlns:office:1.0";
  const styles = new Map<string, { b: boolean; i: boolean; u: boolean }>();
  for (const st of Array.from(doc.getElementsByTagNameNS(NS_STYLE, "style"))) {
    const name = st.getAttributeNS(NS_STYLE, "name");
    const props = st.getElementsByTagNameNS(NS_STYLE, "text-properties")[0];
    if (!name || !props) continue;
    styles.set(name, {
      b: props.getAttributeNS(NS_FO, "font-weight") === "bold",
      i: props.getAttributeNS(NS_FO, "font-style") === "italic",
      u:
        !!props.getAttributeNS(NS_STYLE, "text-underline-style") &&
        props.getAttributeNS(NS_STYLE, "text-underline-style") !== "none",
    });
  }
  const inline = (node: Node): string => {
    let out = "";
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        out += esc(n.nodeValue ?? "");
        return;
      }
      if (n.nodeType !== 1) return;
      const el = n as Element;
      if (el.namespaceURI !== NS_TEXT) return;
      const name = el.localName;
      if (name === "s") out += " ".repeat(Number(el.getAttributeNS(NS_TEXT, "c") || 1));
      else if (name === "tab") out += "    ";
      else if (name === "line-break") out += "<br/>";
      else if (name === "span" || name === "a") {
        let inner = inline(el);
        const st = styles.get(el.getAttributeNS(NS_TEXT, "style-name") ?? "");
        if (st?.b) inner = `<strong>${inner}</strong>`;
        if (st?.i) inner = `<em>${inner}</em>`;
        if (st?.u) inner = `<u>${inner}</u>`;
        out += inner;
      } else if (name === "note") {
        // footnotes are left out of the running text
      } else out += inline(el);
    });
    return out;
  };
  const block = (node: Element): string => {
    let out = "";
    for (const el of Array.from(node.children)) {
      const ns = el.namespaceURI;
      const name = el.localName;
      if (ns === NS_TEXT && name === "h") {
        const level = Math.min(
          6,
          Math.max(1, Number(el.getAttributeNS(NS_TEXT, "outline-level") || 1)),
        );
        out += `<h${level}>${inline(el)}</h${level}>`;
      } else if (ns === NS_TEXT && name === "p") {
        const html = inline(el);
        out += html.trim() ? `<p>${html}</p>` : "";
      } else if (
        ns === NS_TEXT &&
        (name === "list" || name === "list-item" || name === "list-header")
      ) {
        if (name === "list") out += `<ul>${block(el)}</ul>`;
        else out += `<li>${block(el)}</li>`;
      } else if (ns === NS_TABLE && name === "table") {
        let rows = "";
        for (const row of Array.from(el.getElementsByTagNameNS(NS_TABLE, "table-row"))) {
          let cells = "";
          for (const cell of Array.from(row.children).filter((c) => c.localName === "table-cell"))
            cells += `<td>${block(cell)}</td>`;
          rows += `<tr>${cells}</tr>`;
        }
        out += `<table>${rows}</table>`;
      } else if (ns === NS_TEXT && (name === "section" || name === "table-of-content"))
        out += block(el);
    }
    return out;
  };
  const body = doc.getElementsByTagNameNS(NS_OFFICE, "text")[0];
  const html = body ? block(body) : "";
  const m = parse(meta || "<x/>");
  const text = (tag: string) => m.getElementsByTagName(tag)[0]?.textContent?.trim() ?? "";
  return {
    html,
    title: text("dc:title"),
    author: text("dc:creator") || text("meta:initial-creator"),
  };
}

export async function convertToEpub(
  file: File,
  kind: ConvertKind,
  baseTitle: string,
): Promise<{ blob: Blob; title: string; author: string }> {
  let result: Converted;
  if (kind === "txt") {
    result = {
      title: baseTitle,
      author: "",
      chapters: textToChapters(await decodeText(file), baseTitle),
    };
  } else if (kind === "rtf") {
    const text = rtfToText(await decodeText(file));
    result = { title: baseTitle, author: "", chapters: textToChapters(text, baseTitle) };
  } else if (kind === "md") {
    result = htmlToChapters(markdownToHtml(await decodeText(file)), baseTitle);
    result.title =
      result.chapters[0]?.title && result.chapters.length === 1 ? baseTitle : baseTitle;
  } else if (kind === "html") {
    result = htmlToChapters(await decodeText(file), baseTitle);
  } else if (kind === "odt") {
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => f.name === "content.xml" || f.name === "meta.xml",
    });
    const dec = (b: Uint8Array | undefined) => (b ? new TextDecoder().decode(b) : "");
    const odt = odtToHtml(dec(files["content.xml"]), dec(files["meta.xml"]));
    result = htmlToChapters(`<html><body>${odt.html}</body></html>`, baseTitle);
    result.title = odt.title || baseTitle;
    result.author = odt.author;
  } else {
    const mod = (await import("mammoth/mammoth.browser.js")) as unknown as {
      default?: { convertToHtml: (i: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
      convertToHtml?: (i: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
    const mammoth = mod.default ?? mod;
    const { value } = await mammoth.convertToHtml!({ arrayBuffer: await file.arrayBuffer() });
    result = htmlToChapters(`<html><body>${value}</body></html>`, baseTitle);
    result.title = baseTitle;
  }
  return { blob: buildEpub(result), title: result.title || baseTitle, author: result.author };
}

export const __test = { textToChapters, markdownToHtml, rtfToText, odtToHtml };
