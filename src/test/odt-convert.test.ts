// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { __test } from "@/lib/library/convert";

describe("ODT conversion", () => {
  it("turns an OpenDocument text into paragraphs, headings and emphasis", () => {
    const content = `<?xml version="1.0"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"><office:automatic-styles><style:style style:name="T1"><style:text-properties fo:font-weight="bold"/></style:style></office:automatic-styles><office:body><office:text><text:h text:outline-level="1">Titolo</text:h><text:p>Un <text:span text:style-name="T1">grassetto</text:span> e<text:s text:c="2"/>spazi.</text:p></office:text></office:body></office:document-content>`;
    const meta = `<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><office:meta><dc:title>Il libro</dc:title><dc:creator>Ada</dc:creator></office:meta></office:document-meta>`;
    const out = __test.odtToHtml(content, meta);
    expect(out.html).toContain("<h1>Titolo</h1>");
    expect(out.html).toContain("<strong>grassetto</strong>");
    expect(out.title).toBe("Il libro");
    expect(out.author).toBe("Ada");
  });
});
