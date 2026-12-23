import { describe, expect, it } from "vitest";
import { markSectionBreaks } from "@/lib/convert/docxPdf";
import { layoutPage, RichItem } from "@/lib/convert/pdfDocx";
import { toGrid } from "@/lib/convert/pdfGrid";
import { cleanServerUrl, mayUpload } from "@/lib/convert/server";
import { planSlices } from "@/lib/convert/visualPdf";
import { IMAGE_PRESETS } from "@/lib/pdf/compressImages";
import { toLines } from "@/lib/pdf/textLayout";

const item = (str: string, x: number, y: number, extra: Partial<RichItem> = {}): RichItem =>
  ({ str, x, y, w: str.length * 5.5, h: 11, bold: false, italic: false, family: "Arial", ...extra });

describe("a document is uploaded only with a server, the server choice and consent", () => {
  it("never uploads without consent", () => {
    expect(mayUpload("server", false, "https://convert.example.com")).toBe(false);
  });
  it("never uploads when converting on the device or when the site has no server", () => {
    expect(mayUpload("device", true, "https://convert.example.com")).toBe(false);
    expect(mayUpload("server", true, "")).toBe(false);
  });
  it("uploads when all three hold", () => {
    expect(mayUpload("server", true, "https://convert.example.com")).toBe(true);
  });
  it("accepts only encrypted (https) server addresses, or a local test server", () => {
    expect(cleanServerUrl("http://convert.example.com")).toBe("");
    expect(cleanServerUrl("http://localhost:8000")).toBe("http://localhost:8000");
    expect(cleanServerUrl(" https://convert.example.com/ ")).toBe("https://convert.example.com");
    expect(cleanServerUrl("javascript:alert(1)")).toBe("");
    expect(cleanServerUrl(undefined)).toBe("");
  });
});

describe("compression levels", () => {
  it("low keeps more photo detail than medium, and medium more than high", () => {
    const { light, balanced, strong } = IMAGE_PRESETS;
    expect(light.quality).toBeGreaterThan(balanced.quality);
    expect(balanced.quality).toBeGreaterThan(strong.quality);
    expect(light.maxSide).toBeGreaterThan(balanced.maxSide);
    expect(balanced.maxSide).toBeGreaterThan(strong.maxSide);
  });
});

describe("PDF to Word, editable mode", () => {
  it("joins wrapped lines into one paragraph and keeps bold, italic and colour per run", () => {
    const full = "x".repeat(80);
    const page = layoutPage([
      item("Heading", 60, 100, { bold: true, h: 22, color: "c01010" }),
      item(full, 60, 140), item(full, 60, 155), item("the end.", 60, 170),
      item("note", 60, 210, { italic: true }),
    ], 595, 842);
    const paras = page.blocks.filter((b) => b.kind === "para");
    expect(paras).toHaveLength(3);
    expect(paras[0]).toMatchObject({ runs: [{ text: "Heading", bold: true, size: 22, color: "c01010" }] });
    expect(paras[1].kind === "para" && paras[1].runs[0].text).toBe(`${full} ${full} the end.`);
    expect(paras[2]).toMatchObject({ runs: [{ italic: true }] });
  });
  it("turns lines with aligned columns into a table with one cell per value", () => {
    const rows = [["Item", "Qty", "Price"], ["Widget", "4", "19.99"], ["Gadget", "12", "5.50"]];
    const items = rows.flatMap((r, i) => r.map((t, k) => item(t, 60 + k * 160, 300 + i * 18)));
    const page = layoutPage([item("Intro sentence", 60, 250), ...items], 595, 842);
    expect(page.blocks.map((b) => b.kind)).toEqual(["para", "table"]);
    expect(page.blocks[1]).toMatchObject({ rows });
  });
  it("marks a line centred on the page as centred", () => {
    const text = "Centred";
    const w = text.length * 5.5;
    const page = layoutPage([item("x".repeat(80), 60, 100), item(text, (595 - w) / 2, 140)], 595, 842);
    expect(page.blocks[1]).toMatchObject({ kind: "para", align: "center" });
  });
});

describe("PDF to Excel grid", () => {
  it("does not let a heading on the page add an empty column to the table", () => {
    const lines = toLines([
      item("A centred heading", 240, 80),
      item("Item", 60, 120), item("Qty", 220, 120), item("Price", 300, 120),
      item("Widget", 60, 138), item("4", 220, 138), item("19.99", 300, 138),
    ]);
    const grid = toGrid(lines);
    expect(grid[1]).toEqual(["Item", "Qty", "Price"]);
    expect(grid[2]).toEqual(["Widget", 4, 19.99]);
  });
});

describe("Word to PDF page slicing", () => {
  it("never cuts through a line of text", () => {
    const boxes = Array.from({ length: 40 }, (_, i) => ({ top: i * 30, bottom: i * 30 + 24 }));
    const slices = planSlices(1200, 500, 400, 50, boxes.map((b) => b.bottom), boxes);
    for (const s of slices) for (const b of boxes) expect(b.top < s.to - 0.5 && b.bottom > s.to + 0.5).toBe(false);
    expect(slices[0].from).toBe(0);
    expect(slices[slices.length - 1].to).toBe(1200);
    expect(slices.slice(1).every((s) => s.offset === 50 && s.to - s.from <= 400)).toBe(true);
  });
});

describe("Word sections that start on a new page", () => {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const doc = (type: string) =>
    `<w:document ${W}><w:body><w:p><w:pPr><w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr></w:pPr></w:p><w:p/><w:sectPr>${type}<w:pgSz w:w="15840" w:h="12240"/></w:sectPr></w:body></w:document>`;
  it("get a page break so the next page size starts on its own page", () => {
    expect(markSectionBreaks(doc(""))).toMatch(/<w:br w:type="page"\/>/);
  });
  it("are left alone when the next section is continuous", () => {
    expect(markSectionBreaks(doc('<w:type w:val="continuous"/>'))).not.toMatch(/w:br/);
  });
});
