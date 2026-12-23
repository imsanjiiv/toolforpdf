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
    throw new PdfError("damaged", "This file could not be read as a PDF. It may be damaged, try Repair PDF.");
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

import type { TextItem } from "./textLayout";

export { lineCells, lineString, toLines } from "./textLayout";
export type { TextItem };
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
