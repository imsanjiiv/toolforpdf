import { readFileSync } from "node:fs";
import { degrees, PDFDocument, StandardFonts } from "pdf-lib";
import type { OpContext } from "@/lib/pdf/ops";
import { createQpdf, Qpdf } from "@/lib/pdf/qpdf";

const wasm = readFileSync("node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm");

/** Context that runs jobs in-process with the real qpdf engine. */
export function testContext(): OpContext & { values: number[] } {
  let q: Promise<Qpdf> | null = null;
  const values: number[] = [];
  return { values, qpdf: () => (q ??= createQpdf({ wasmBinary: wasm })), progress: (v) => void values.push(v) };
}

export const SIZES: [number, number][] = [[595, 842], [842, 595], [400, 600], [595, 842], [612, 792]];

/** Five pages of different sizes; page 4 is stored rotated by 90°. Each page says "Sample page N". */
export async function samplePdf(label = "Sample", compress = false): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  SIZES.forEach((s, i) => {
    const p = d.addPage(s);
    p.drawText(`${label} page ${i + 1}`, { x: 50, y: s[1] - 80, size: 24, font: f });
    if (i === 3) p.setRotation(degrees(90));
  });
  return d.save({ useObjectStreams: compress });
}

export async function describePdf(bytes: Uint8Array) {
  const d = await PDFDocument.load(bytes);
  return d.getPages().map((p) => ({ w: Math.round(p.getWidth()), h: Math.round(p.getHeight()), rot: p.getRotation().angle }));
}

/** Text of every page, read with pdf.js (an independent reader). Throws PasswordException when locked. */
export async function pdfText(bytes: Uint8Array, password?: string): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: bytes.slice(), password, useSystemFonts: true, verbosity: 0 }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    out.push(tc.items.map((it: any) => it.str).join(" ").trim());
  }
  await doc.destroy();
  return out;
}
