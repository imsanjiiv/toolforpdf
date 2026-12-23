// Drawing operations built on pdf-lib. Every function takes PDF bytes and returns new PDF bytes.
// Positions are worked out in "visual" space — the page as a reader shows it, after /Rotate and
// the crop box are applied — so results land where the user expects on rotated or cropped pages.
import { degrees, PDFDocument, PDFName, PDFPage, rgb, StandardFonts } from "pdf-lib";
import { PdfError } from "./errors";
import { sniffKind } from "./files";

export async function loadForEdit(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e: any) {
    if (/encrypt/i.test(String(e?.message))) {
      throw new PdfError("encrypted", "This PDF is password protected. Remove the password with Unlock PDF first.");
    }
    throw new PdfError("damaged", "This file could not be read as a PDF. It may be damaged — try Repair PDF.");
  }
}

export interface Geometry {
  /** Visible box in page space. */
  x: number; y: number; w: number; h: number;
  /** Clockwise display rotation: 0, 90, 180 or 270. */
  rot: number;
  /** Size as displayed. */
  vw: number; vh: number;
  /** Maps a visual point (origin bottom-left of the displayed page) to page space. */
  toPage(vx: number, vy: number): { x: number; y: number };
  /** Rotation to give drawn content so that it appears upright. */
  upright: number;
}

export function geometry(page: PDFPage): Geometry {
  const box = page.getCropBox();
  const { x, y, width: w, height: h } = box;
  const rot = (((page.getRotation().angle % 360) + 360) % 360);
  const swap = rot === 90 || rot === 270;
  const toPage = (vx: number, vy: number) => {
    if (rot === 90) return { x: x + w - vy, y: y + vx };
    if (rot === 180) return { x: x + w - vx, y: y + h - vy };
    if (rot === 270) return { x: x + vy, y: y + h - vx };
    return { x: x + vx, y: y + vy };
  };
  return { x, y, w, h, rot, vw: swap ? h : w, vh: swap ? w : h, toPage, upright: rot === 0 ? 0 : rot === 90 ? 90 : rot === 180 ? 180 : 270 };
}

/** Text that cannot be written with the built-in Helvetica font (WinAnsi) is rejected up front. */
function assertWinAnsi(text: string, font: any) {
  try {
    font.encodeText(text);
  } catch {
    throw new PdfError("invalid-input", "This text contains characters the built-in font cannot draw. Use Latin letters, digits and common punctuation.");
  }
}

export interface WatermarkOptions { text: string; size: number; opacity: number; angle: number }

export async function watermark(bytes: Uint8Array, o: WatermarkOptions): Promise<Uint8Array> {
  const text = o.text.trim();
  if (!text) throw new PdfError("invalid-input", "Enter the watermark text.");
  const pdf = await loadForEdit(bytes);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  assertWinAnsi(text, font);
  const tw = font.widthOfTextAtSize(text, o.size);
  const th = font.heightAtSize(o.size, { descender: false });
  for (const page of pdf.getPages()) {
    const g = geometry(page);
    // Centre of the text sits on the centre of the visible page; pdf-lib rotates around the text origin.
    const a = (o.angle * Math.PI) / 180;
    const vx = g.vw / 2 - (Math.cos(a) * tw) / 2 + (Math.sin(a) * th) / 2;
    const vy = g.vh / 2 - (Math.sin(a) * tw) / 2 - (Math.cos(a) * th) / 2;
    const p = g.toPage(vx, vy);
    page.drawText(text, {
      x: p.x, y: p.y, size: o.size, font,
      color: rgb(0.95, 0.75, 0), opacity: Math.min(1, Math.max(0.02, o.opacity)),
      rotate: degrees(o.angle + g.upright),
    });
  }
  return pdf.save();
}

export type Corner = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
export interface PageNumberOptions { position: Corner; size: number; start: number; showTotal: boolean }

export async function pageNumbers(bytes: Uint8Array, o: PageNumberOptions): Promise<Uint8Array> {
  const pdf = await loadForEdit(bytes);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();
  const size = Math.min(72, Math.max(6, o.size || 12));
  const start = Math.max(0, Math.floor(o.start || 1));
  const margin = 24;
  pages.forEach((page, i) => {
    const g = geometry(page);
    const text = o.showTotal ? `${i + start} / ${pages.length + start - 1}` : `${i + start}`;
    const tw = font.widthOfTextAtSize(text, size);
    let vx = margin;
    if (o.position.endsWith("right")) vx = g.vw - tw - margin;
    if (o.position.endsWith("center")) vx = (g.vw - tw) / 2;
    const vy = o.position.startsWith("top") ? g.vh - margin - size : margin;
    const p = g.toPage(vx, vy);
    page.drawText(text, { x: p.x, y: p.y, size, font, color: rgb(0.2, 0.2, 0.2), rotate: degrees(g.upright) });
  });
  return pdf.save();
}

export interface Margins { top: number; right: number; bottom: number; left: number }

/** Crops pages by visual margins (points). `margins` holds one entry per page, or a single entry for all pages. */
export async function crop(bytes: Uint8Array, margins: Margins[]): Promise<Uint8Array> {
  const pdf = await loadForEdit(bytes);
  pdf.getPages().forEach((page, i) => {
    const m = margins[i] ?? margins[0];
    if (!m) return;
    const g = geometry(page);
    const v = { top: Math.max(0, m.top), right: Math.max(0, m.right), bottom: Math.max(0, m.bottom), left: Math.max(0, m.left) };
    // Visual margins expressed as margins of the unrotated page box.
    const pm =
      g.rot === 90 ? { left: v.top, right: v.bottom, bottom: v.left, top: v.right }
      : g.rot === 180 ? { left: v.right, right: v.left, bottom: v.top, top: v.bottom }
      : g.rot === 270 ? { left: v.bottom, right: v.top, bottom: v.right, top: v.left }
      : v;
    const w = g.w - pm.left - pm.right;
    const h = g.h - pm.top - pm.bottom;
    if (w < 10 || h < 10) throw new PdfError("invalid-input", `The margins leave nothing of page ${i + 1}. Make them smaller.`);
    const nx = g.x + pm.left;
    const ny = g.y + pm.bottom;
    page.setMediaBox(nx, ny, w, h);
    page.setCropBox(nx, ny, w, h);
    for (const key of ["TrimBox", "ArtBox", "BleedBox"]) page.node.delete(PDFName.of(key));
  });
  return pdf.save();
}

const A4: [number, number] = [595.28, 841.89];
export const NUP_LAYOUTS: Record<string, { cols: number; rows: number; landscape: boolean }> = {
  "2": { cols: 2, rows: 1, landscape: true },
  "4": { cols: 2, rows: 2, landscape: false },
  "6": { cols: 3, rows: 2, landscape: true },
  "9": { cols: 3, rows: 3, landscape: false },
};

export async function nup(bytes: Uint8Array, layout: string): Promise<Uint8Array> {
  const def = NUP_LAYOUTS[layout];
  if (!def) throw new PdfError("invalid-input", "Unknown layout.");
  const src = await loadForEdit(bytes);
  const out = await PDFDocument.create();
  const pages = src.getPages();
  const geos = pages.map(geometry);
  const embedded = await out.embedPages(
    pages,
    geos.map((g) => ({ left: g.x, bottom: g.y, right: g.x + g.w, top: g.y + g.h })),
  );
  const [sw, sh] = def.landscape ? [A4[1], A4[0]] : A4;
  const per = def.cols * def.rows;
  const cellW = sw / def.cols;
  const cellH = sh / def.rows;
  for (let i = 0; i < embedded.length; i += per) {
    const sheet = out.addPage([sw, sh]);
    for (let j = 0; j < per && i + j < embedded.length; j++) {
      const g = geos[i + j];
      const ep = embedded[i + j];
      const s = Math.min(cellW / g.vw, cellH / g.vh) * 0.95;
      const X = (j % def.cols) * cellW + (cellW - g.vw * s) / 2;
      const Y = sh - (Math.floor(j / def.cols) + 1) * cellH + (cellH - g.vh * s) / 2;
      // Draw the page turned the way a reader would show it.
      const origin =
        g.rot === 90 ? { x: X, y: Y + g.w * s }
        : g.rot === 180 ? { x: X + g.w * s, y: Y + g.h * s }
        : g.rot === 270 ? { x: X + g.h * s, y: Y }
        : { x: X, y: Y };
      sheet.drawPage(ep, { ...origin, xScale: s, yScale: s, rotate: degrees(-g.rot) });
    }
  }
  return out.save();
}

/** Reads the EXIF orientation (1-8) of a JPEG; 1 when absent. */
export function jpegOrientation(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 < b.length && b[i] === 0xff) {
    const marker = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) {
      const t = i + 10;
      const le = b[t] === 0x49;
      const u16 = (o: number) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const u32 = (o: number) => (le ? u16(o) | (u16(o + 2) << 16) : (u16(o) << 16) | u16(o + 2));
      const ifd = t + u32(t + 4);
      const n = u16(ifd);
      for (let k = 0; k < n; k++) {
        const e = ifd + 2 + k * 12;
        if (e + 12 > b.length) break;
        if (u16(e) === 0x0112) {
          const v = u16(e + 8);
          return v >= 1 && v <= 8 ? v : 1;
        }
      }
      return 1;
    }
    if (marker === 0xda) break;
    i += 2 + len;
  }
  return 1;
}

export interface ImagesOptions { page: "fit" | "a4"; margin: number }

/** One page per image, in the given order. JPEG and PNG are detected from their bytes, not their names. */
export async function imagesToPdf(
  images: Uint8Array[],
  o: ImagesOptions,
  progress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  if (!images.length) throw new PdfError("invalid-input", "Add at least one image.");
  const pdf = await PDFDocument.create();
  for (let i = 0; i < images.length; i++) {
    const bytes = images[i];
    const kind = sniffKind(bytes.subarray(0, 16));
    if (kind !== "jpg" && kind !== "png") throw new PdfError("invalid-input", `Image ${i + 1} is not a JPG or PNG file.`);
    let img;
    try {
      img = kind === "png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    } catch {
      throw new PdfError("invalid-input", `Image ${i + 1} could not be read. It may be damaged.`);
    }
    const orient = kind === "jpg" ? jpegOrientation(bytes) : 1;
    const rot = orient === 6 ? 90 : orient === 3 ? 180 : orient === 8 ? 270 : 0; // clockwise turn needed for display
    const swap = rot === 90 || rot === 270;
    const vw = swap ? img.height : img.width;
    const vh = swap ? img.width : img.height;
    let pw = vw, ph = vh, s = 1, X = 0, Y = 0;
    if (o.page === "a4") {
      [pw, ph] = vw > vh ? [A4[1], A4[0]] : A4;
      const m = Math.max(0, o.margin);
      s = Math.min((pw - 2 * m) / vw, (ph - 2 * m) / vh);
      X = (pw - vw * s) / 2;
      Y = (ph - vh * s) / 2;
    }
    const page = pdf.addPage([pw, ph]);
    const w = img.width * s, h = img.height * s;
    const origin =
      rot === 90 ? { x: X, y: Y + w }
      : rot === 180 ? { x: X + w, y: Y + h }
      : rot === 270 ? { x: X + h, y: Y }
      : { x: X, y: Y };
    page.drawImage(img, { ...origin, width: w, height: h, rotate: degrees(-rot) });
    progress?.(i + 1, images.length);
  }
  return pdf.save();
}

export type Anchor = "br" | "bl" | "tr" | "tl" | "center";

/** Places a PNG (for example a drawn signature) on one page, upright as displayed. */
export async function placeImage(bytes: Uint8Array, png: Uint8Array, o: { page: number; anchor: Anchor; width: number }): Promise<Uint8Array> {
  const pdf = await loadForEdit(bytes);
  const count = pdf.getPageCount();
  if (!(o.page >= 1 && o.page <= count)) throw new PdfError("invalid-input", `Choose a page between 1 and ${count}.`);
  const img = await pdf.embedPng(png);
  const page = pdf.getPage(o.page - 1);
  const g = geometry(page);
  const margin = 36;
  const w = Math.min(Math.max(20, o.width), g.vw - 2 * margin);
  const h = (w * img.height) / img.width;
  let vx = g.vw - w - margin, vy = margin;
  if (o.anchor === "bl" || o.anchor === "tl") vx = margin;
  if (o.anchor === "tr" || o.anchor === "tl") vy = g.vh - h - margin;
  if (o.anchor === "center") { vx = (g.vw - w) / 2; vy = (g.vh - h) / 2; }
  const p = g.toPage(vx, vy);
  page.drawImage(img, { x: p.x, y: p.y, width: w, height: h, rotate: degrees(g.upright) });
  return pdf.save();
}
