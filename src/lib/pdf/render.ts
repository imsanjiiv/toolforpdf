// Reading and rendering PDFs with pdf.js. pdf.js does its parsing in its own worker.
import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PdfError } from "./errors";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

// Character maps, the 14 standard fonts and the JPEG 2000 / JBIG2 decoders are served from /pdfjs
// (see the pdfjsAssets plugin in vite.config.ts). Without them some PDFs render with missing text or images.
const ASSETS = `${import.meta.env.BASE_URL}pdfjs/`;

export type { PDFDocumentProxy, PDFPageProxy };

export async function openPdf(source: Blob | Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const data = source instanceof Uint8Array ? source : new Uint8Array(await source.arrayBuffer());
  try {
    return await pdfjsLib.getDocument({
      data,
      password,
      cMapUrl: `${ASSETS}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${ASSETS}standard_fonts/`,
      wasmUrl: `${ASSETS}wasm/`,
    }).promise;
  } catch (e: any) {
    if (e?.name === "PasswordException") {
      throw new PdfError("encrypted", "This PDF is password protected. Remove the password with Unlock PDF first.");
    }
    throw new PdfError("damaged", "This file could not be read as a PDF. It may be damaged — try Repair PDF.");
  }
}

/** Largest canvas edge we will allocate; beyond this browsers fail silently and return blank images. */
const MAX_EDGE = 8192;

export async function renderPage(page: PDFPageProxy, scale: number): Promise<HTMLCanvasElement> {
  let viewport = page.getViewport({ scale });
  const longest = Math.max(viewport.width, viewport.height);
  if (longest > MAX_EDGE) viewport = page.getViewport({ scale: (scale * MAX_EDGE) / longest });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PdfError("failed", "Your browser ran out of memory for rendering this page.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}

export function canvasBlob(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b && b.size > 0 ? resolve(b) : reject(new PdfError("failed", "A page could not be turned into an image."))), type, quality),
  );
}

/** Frees the pixel memory of a canvas straight away instead of waiting for garbage collection. */
export function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export interface TextItem { str: string; x: number; y: number; w: number; h: number }
export interface PageText { items: TextItem[]; width: number; height: number; chars: number }

/** Text of one page with positions (origin top-left, points). */
export async function pageText(page: PDFPageProxy): Promise<PageText> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: TextItem[] = [];
  let chars = 0;
  for (const it of content.items as any[]) {
    if (typeof it.str !== "string" || !it.str.trim()) continue;
    const [x, y] = viewport.convertToViewportPoint(it.transform[4], it.transform[5]);
    const h = Math.abs(it.height) || Math.hypot(it.transform[2], it.transform[3]);
    items.push({ str: it.str, x, y, w: Math.abs(it.width), h });
    chars += it.str.replace(/\s/g, "").length;
  }
  return { items, width: viewport.width, height: viewport.height, chars };
}

/** Groups positioned text into reading-order lines; each line keeps its cells left to right. */
export function toLines(items: TextItem[]): TextItem[][] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    const tol = Math.max(2, (it.h || 10) * 0.45);
    if (last && Math.abs(last[0].y - it.y) <= tol) last.push(it);
    else lines.push([it]);
  }
  lines.forEach((l) => l.sort((a, b) => a.x - b.x));
  return lines;
}

/** Joins the cells of a line into a sentence, adding a space only where there is a visible gap. */
export function lineString(line: TextItem[]): string {
  let out = "";
  line.forEach((it, i) => {
    if (i > 0) {
      const prev = line[i - 1];
      const gap = it.x - (prev.x + prev.w);
      if (gap > (prev.h || 10) * 0.15 && !out.endsWith(" ") && !it.str.startsWith(" ")) out += " ";
    }
    out += it.str;
  });
  return out.replace(/\s+/g, " ").trim();
}

/** Splits a line into table cells wherever the horizontal gap is clearly wider than a word space. */
export function lineCells(line: TextItem[]): string[] {
  const cells: TextItem[][] = [];
  line.forEach((it, i) => {
    const prev = line[i - 1];
    if (prev && it.x - (prev.x + prev.w) <= Math.max(6, (prev.h || 10) * 0.9)) cells[cells.length - 1].push(it);
    else cells.push([it]);
  });
  return cells.map(lineString);
}
