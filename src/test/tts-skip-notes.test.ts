// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { markSkipped, parseSsml } from "@/lib/tts/foliate-speech";

// foliate-js has no types: loaded as plain modules
// @ts-expect-error no declaration file
import { TTS } from "foliate-js/tts.js";
// @ts-expect-error no declaration file
import { textWalker } from "foliate-js/text-walker.js";

function sentencesOf(html: string, skip: boolean): string[] {
  const doc = new DOMParser().parseFromString(
    `<html lang="it" xmlns="http://www.w3.org/1999/xhtml"><body>${html}</body></html>`,
    "text/html",
  );
  if (skip) markSkipped(doc);
  const tts = new TTS(doc, textWalker, () => undefined, "sentence");
  const out: string[] = [];
  for (let ssml = tts.start(); ssml; ssml = tts.next())
    out.push(...parseSsml(ssml).sentences.map((s) => s.text));
  return out;
}

describe("read-aloud skips notes", () => {
  const html =
    '<p>La vita è bella.<sup>12</sup> Davvero molto bella<a href="#n3">3</a> e H<sub>2</sub>O è acqua.</p>' +
    '<p>Altra frase<a epub:type="noteref" href="#n4">[4]</a>.</p>' +
    '<aside epub:type="footnote" id="n3"><p>3. Nota a piè di pagina da non leggere.</p></aside>' +
    "<p>Fine del brano.</p>";

  it("reads the numbers when the option is off", () => {
    const text = sentencesOf(html, false).join(" ");
    expect(text).toContain("12");
    expect(text).toContain("Nota a piè di pagina");
  });

  it("drops superscripts, subscripts, note numbers and the notes themselves", () => {
    const text = sentencesOf(html, true).join(" ");
    expect(text).toContain("La vita è bella.");
    expect(text).toContain("Fine del brano.");
    expect(text).not.toMatch(/\b12\b/);
    expect(text).not.toContain("[4]");
    expect(text).not.toContain("Nota a piè di pagina");
    expect(text).not.toMatch(/bella3|H2O/);
  });
});
