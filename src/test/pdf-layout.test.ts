// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { crop, imagesToPdf, jpegOrientation, nup, pageNumbers, watermark } from "@/lib/pdf/layout";
import { describePdf, pdfText, samplePdf, SIZES } from "./helpers";

/** Position of the last piece of text on a page, in page space, read with pdf.js. */
async function lastTextAt(bytes: Uint8Array, pageNo: number) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true, verbosity: 0 }).promise;
  const items = (await (await doc.getPage(pageNo)).getTextContent()).items as any[];
  const it = items[items.length - 1];
  await doc.destroy();
  return { str: it.str as string, x: it.transform[4] as number, y: it.transform[5] as number };
}

describe("drawing follows the page as it is displayed", () => {
  it("page numbers land at the visible bottom centre, also on a rotated page", async () => {
    const out = await pageNumbers(await samplePdf(), { position: "bottom-center", size: 12, start: 1, showTotal: true });
    expect(await describePdf(out)).toEqual(SIZES.map(([w, h], i) => ({ w, h, rot: i === 3 ? 90 : 0 })));
    const upright = await lastTextAt(out, 1);
    expect(upright.str).toBe("1 / 5");
    expect(upright.y).toBeCloseTo(24, 0);
    expect(upright.x).toBeGreaterThan(270);
    expect(upright.x).toBeLessThan(300);
    // Page 4 is 595 x 842 stored with /Rotate 90: its visible bottom edge is the right edge of the stored page.
    const turned = await lastTextAt(out, 4);
    expect(turned.str).toBe("4 / 5");
    expect(turned.x).toBeCloseTo(595 - 24, 0);
    // Displayed 842 wide, so the centre sits about 421 along the stored page's height.
    expect(turned.y).toBeGreaterThan(400);
    expect(turned.y).toBeLessThan(421);
  });

  it("numbering starts where asked and can hide the total", async () => {
    const out = await pageNumbers(await samplePdf(), { position: "top-right", size: 10, start: 7, showTotal: false });
    expect((await lastTextAt(out, 1)).str).toBe("7");
    expect((await lastTextAt(out, 5)).str).toBe("11");
  });

  it("watermark is added to every page and keeps the page text", async () => {
    const out = await watermark(await samplePdf(), { text: "DRAFT", size: 60, opacity: 0.3, angle: 45 });
    const text = await pdfText(out);
    expect(text).toHaveLength(5);
    text.forEach((t, i) => expect(t).toMatch(new RegExp(`^Sample page ${i + 1}\\s+DRAFT$`)));
  });

  it("watermark refuses text the built-in font cannot draw instead of writing garbage", async () => {
    await expect(watermark(await samplePdf(), { text: "机密", size: 60, opacity: 0.3, angle: 0 })).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("crop trims the visible margins, mapped through page rotation", async () => {
    const out = await crop(await samplePdf(), [{ top: 10, right: 20, bottom: 30, left: 40 }]);
    const doc = await PDFDocument.load(out);
    const first = doc.getPage(0).getMediaBox();
    expect([first.x, first.y, first.width, first.height]).toEqual([40, 30, 595 - 60, 842 - 40]);
    // Rotated 90°: visible top is the stored left edge, visible left is the stored bottom edge.
    const turned = doc.getPage(3).getMediaBox();
    expect([turned.x, turned.y, turned.width, turned.height]).toEqual([10, 40, 595 - 40, 842 - 60]);
    expect(doc.getPage(3).getRotation().angle).toBe(90);
  });

  it("crop refuses margins that leave nothing", async () => {
    await expect(crop(await samplePdf(), [{ top: 400, right: 0, bottom: 400, left: 0 }])).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("N-up puts 4 pages on each A4 sheet", async () => {
    const out = await nup(await samplePdf(), "4");
    expect(await describePdf(out)).toEqual([{ w: 595, h: 842, rot: 0 }, { w: 595, h: 842, rot: 0 }]);
    const two = await nup(await samplePdf(), "2");
    expect(await describePdf(two)).toEqual([{ w: 842, h: 595, rot: 0 }, { w: 842, h: 595, rot: 0 }, { w: 842, h: 595, rot: 0 }]);
  });
});

describe("images to PDF", () => {
  // Smallest valid PNG: 1x1 pixel.
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

  it("makes one page per image at the image's own size", async () => {
    const out = await imagesToPdf([png, png], { page: "fit", margin: 0 });
    expect(await describePdf(out)).toEqual([{ w: 1, h: 1, rot: 0 }, { w: 1, h: 1, rot: 0 }]);
  });

  it("rejects a file that is not an image", async () => {
    await expect(imagesToPdf([new TextEncoder().encode("not an image")], { page: "fit", margin: 0 })).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("reads the EXIF orientation of a JPEG", () => {
    // SOI, APP1 "Exif", little-endian TIFF with one IFD entry: Orientation (0x0112) = 6.
    const exif = [0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
      0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
    expect(jpegOrientation(Uint8Array.from(exif))).toBe(6);
    expect(jpegOrientation(Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x02]))).toBe(1);
  });
});
