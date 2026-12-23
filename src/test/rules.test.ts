import { describe, expect, it } from "vitest";
import { baseName, escapeHtml, formatBytes, savedPercent, sniffKind } from "@/lib/pdf/files";
import { parsePageList, parseRangeGroups, toRangeString } from "@/lib/pdf/pages";
import { isWinAnsi, sanitizeHtml } from "@/lib/convert/htmlPdf";
import { homepageFilter, relatedTools, searchTools, tools } from "@/lib/tools";

const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

describe("file signatures decide what a file is", () => {
  it("recognises PDF, JPEG, PNG, ZIP and legacy Office by their first bytes", () => {
    expect(sniffKind(bytes("%PDF-1.7\n"))).toBe("pdf");
    expect(sniffKind(bytes("junk\n%PDF-1.4"))).toBe("pdf");
    expect(sniffKind(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(sniffKind(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBe("png");
    expect(sniffKind(Uint8Array.from([0x50, 0x4b, 0x03, 0x04]))).toBe("zip");
    expect(sniffKind(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0]))).toBe("ole");
  });
  it("does not take text or an empty file for a PDF", () => {
    expect(sniffKind(bytes("hello, this is text"))).toBe("text");
    expect(sniffKind(new Uint8Array())).toBe("unknown");
  });
});

describe("file names are safe to reuse", () => {
  it("drops the extension and anything that could act as markup or a path", () => {
    expect(baseName("report.final.pdf")).toBe("report.final");
    expect(baseName('<img src=x onerror=alert(1)>.pdf')).toBe("_img src=x onerror=alert(1)_");
    expect(baseName("../../etc/passwd.pdf")).toBe(".._.._etc_passwd");
    expect(baseName(".pdf")).toBe("document");
  });
  it("escapes HTML", () => {
    expect(escapeHtml(`<b a="1">&'`)).toBe("&lt;b a=&quot;1&quot;&gt;&amp;&#39;");
  });
});

describe("sizes and savings are reported truthfully", () => {
  it("never reports a saving when the result is not smaller", () => {
    expect(savedPercent(1000, 1000)).toBe(0);
    expect(savedPercent(1000, 1200)).toBe(0);
  });
  it("reports real savings, with a decimal when small", () => {
    expect(savedPercent(1000, 250)).toBe(75);
    expect(savedPercent(1000, 995)).toBe(0.5);
  });
  it("formats sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.00 MB");
  });
});

describe("page ranges", () => {
  it("parses ranges into groups and flat lists", () => {
    expect(parseRangeGroups("1-3, 5", 10)).toEqual([[1, 2, 3], [5]]);
    expect(parsePageList("5, 1-2, 2", 10)).toEqual([1, 2, 5]);
    expect(toRangeString([1, 2, 3, 5, 7, 8])).toBe("1-3,5,7-8");
  });
  it("rejects anything outside the document or malformed, instead of guessing", () => {
    expect(() => parseRangeGroups("2-9", 5)).toThrow(/outside this document/);
    expect(() => parseRangeGroups("0", 5)).toThrow();
    expect(() => parseRangeGroups("3-1", 5)).toThrow(/backwards/);
    expect(() => parseRangeGroups("a-b", 5)).toThrow(/not a page or range/);
    expect(() => parseRangeGroups("", 5)).toThrow();
  });
});

describe("HTML is made inert before it is converted", () => {
  it("removes scripts, frames, event handlers and javascript: links", () => {
    const out = sanitizeHtml(`<h1 onclick="x()">T</h1><script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">l</a><iframe src="//e"></iframe>`);
    expect(out).not.toMatch(/script|onerror|onclick|javascript:|iframe/i);
    expect(out).toContain("<h1>T</h1>");
  });
  it("knows which text the built-in PDF fonts can write", () => {
    expect(isWinAnsi("Café – “quoted” € 10")).toBe(true);
    expect(isWinAnsi("हिन्दी")).toBe(false);
    expect(isWinAnsi("日本語")).toBe(false);
  });
});

describe("tool search", () => {
  it("lists all 26 tools by default", () => {
    expect(tools).toHaveLength(26);
    expect(searchTools("")).toHaveLength(26);
  });
  it("finds tools by name, by what they do and by category", () => {
    expect(searchTools("compress").map((t) => t.slug)).toEqual(["compress-pdf"]);
    expect(searchTools("password").map((t) => t.slug).sort()).toEqual(["protect-pdf", "unlock-pdf"]);
    expect(searchTools("docx").map((t) => t.slug).sort()).toEqual(["pdf-to-word", "word-to-pdf"]);
    expect(searchTools("", "security").map((t) => t.slug)).toEqual(["protect-pdf", "unlock-pdf"]);
    expect(searchTools("word", "convert-to").map((t) => t.slug)).toEqual(["word-to-pdf"]);
    expect(searchTools("zzzz")).toEqual([]);
  });
});

describe("tool groups", () => {
  it("the homepage defaults to Organize PDF instead of showing every tool", () => {
    for (const value of [null, "all", "invalid"]) {
      expect(homepageFilter(value)).toBe("organize");
      expect(searchTools("", homepageFilter(value))).toHaveLength(7);
    }
  });
  it("homepage tags only show tools belonging to the selected group", () => {
    for (const category of ["organize", "optimize", "convert-to", "convert-from", "edit", "security"] as const) {
      expect(homepageFilter(category)).toBe(category);
      expect(searchTools("", homepageFilter(category))).toEqual(tools.filter((t) => t.category === category));
    }
    expect(homepageFilter("convert")).toBe("convert");
  });
  it("the Convert PDF menu entry shows both converter categories and nothing else", () => {
    const found = searchTools("", "convert");
    expect(found).toHaveLength(10);
    expect(found.every((t) => t.category === "convert-to" || t.category === "convert-from")).toBe(true);
  });
  it("related tools never include the tool itself and start with its own category", () => {
    const related = relatedTools("protect-pdf");
    expect(related).toHaveLength(4);
    expect(related.map((t) => t.slug)).not.toContain("protect-pdf");
    expect(related[0].slug).toBe("unlock-pdf");
    expect(relatedTools("no-such-tool")).toEqual([]);
  });
});
