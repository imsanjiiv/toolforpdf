import { PdfError } from "./errors";
import type { OpName, OpResult, ops } from "./ops";

export interface JobOptions {
  signal?: AbortSignal;
  onProgress?: (value: number, label?: string) => void;
}

type Payload<K extends OpName> = Parameters<(typeof ops)[K]>[0];

function buffersOf(value: unknown, out: ArrayBuffer[] = [], depth = 0): ArrayBuffer[] {
  if (value instanceof Uint8Array) out.push(value.buffer as ArrayBuffer);
  else if (depth < 3 && value && typeof value === "object") {
    for (const v of Array.isArray(value) ? value : Object.values(value)) buffersOf(v, out, depth + 1);
  }
  return out;
}

/**
 * Runs a PDF job in a dedicated Web Worker. Input buffers are handed over (not copied).
 * Aborting the signal terminates the worker immediately.
 */
export function runPdfJob<K extends OpName>(op: K, payload: Payload<K>, opts: JobOptions = {}): Promise<OpResult> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) return reject(new PdfError("cancelled", "Cancelled."));
    const worker = new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module" });
    const finish = (fn: () => void) => {
      opts.signal?.removeEventListener("abort", onAbort);
      worker.terminate();
      fn();
    };
    const onAbort = () => finish(() => reject(new PdfError("cancelled", "Cancelled.")));
    opts.signal?.addEventListener("abort", onAbort);
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.t === "progress") opts.onProgress?.(m.value, m.label);
      else if (m.t === "ok") finish(() => resolve(m.result));
      else finish(() => reject(new PdfError(m.code, m.message)));
    };
    worker.onerror = () => finish(() => reject(new PdfError("failed", "The PDF engine could not start. Reload the page and try again.")));
    worker.postMessage({ op, payload }, [...new Set(buffersOf(payload))]);
  });
}

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: "application/pdf" });
