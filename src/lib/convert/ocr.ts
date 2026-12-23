// Optical character recognition for scanned pages, using Tesseract compiled to WebAssembly.
// The engine itself ships with the app. The English language model (about 4 MB) is downloaded
// from the jsDelivr CDN the first time OCR is used; the document never leaves the browser.
import { PdfError } from "@/lib/pdf/errors";

export interface OcrEngine {
  /** Recognised text of one page image, one entry per line. */
  read(canvas: HTMLCanvasElement): Promise<string[]>;
  close(): Promise<void>;
}

// Served as plain files by the vendorAssets plugin (see vite.config.ts).
const asset = (name: string) => new URL(`${import.meta.env.BASE_URL}ocr/${name}`, window.location.href).href;

const LOAD_ERROR =
  "The text recognition engine could not be loaded. Check your internet connection (the language model is downloaded once) and try again.";

export async function startOcr(onStatus?: (label: string) => void): Promise<OcrEngine> {
  const { createWorker } = await import("tesseract.js");
  const make = (core: string) =>
    new Promise<Awaited<ReturnType<typeof createWorker>>>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), 90_000);
      createWorker("eng", 1, {
        workerPath: asset("worker.min.js"),
        corePath: asset(core),
        logger: (m: any) => m?.status && onStatus?.(String(m.status)),
        errorHandler: (e: unknown) => reject(e),
      }).then(resolve, reject).finally(() => clearTimeout(timer));
    });
  let worker: Awaited<ReturnType<typeof createWorker>>;
  try {
    worker = await make("tesseract-core-simd-lstm.wasm.js");
  } catch {
    try {
      worker = await make("tesseract-core-lstm.wasm.js");
    } catch {
      throw new PdfError("failed", LOAD_ERROR);
    }
  }
  return {
    read: async (canvas) => {
      const { data } = await worker.recognize(canvas);
      return String(data.text ?? "").split(/\r?\n/).map((l) => l.trim());
    },
    close: async () => { await worker.terminate(); },
  };
}
