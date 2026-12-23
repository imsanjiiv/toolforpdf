// Optional conversion server (see /conversion-service). LibreOffice and pdf2docx cannot run in a
// browser, so the Office converters can hand a document to this server when the site has one
// configured and the visitor has agreed to the upload. Without a server everything stays on the device.
import type { RunContext } from "@/hooks/use-job";
import { PdfError, PdfErrorCode } from "@/lib/pdf/errors";

/** Address of the conversion server, without a trailing slash; empty when the site has none. */
export const cleanServerUrl = (value: unknown): string => {
  const url = String(value ?? "").trim().replace(/\/+$/, "");
  // Documents travel only over an encrypted connection; plain http is accepted for a local test server only.
  return /^https:\/\/[^\s/]+/i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url) ? url : "";
};

export const CONVERSION_SERVER = cleanServerUrl(import.meta.env.VITE_CONVERSION_API_URL);
export const hasServer = () => CONVERSION_SERVER !== "";

export type Engine = "device" | "server";

/** A document only leaves the device when a server exists, it was chosen and the upload was agreed to. */
export const mayUpload = (engine: Engine, consent: boolean, server = CONVERSION_SERVER) =>
  server !== "" && engine === "server" && consent;

const KNOWN: PdfErrorCode[] = ["encrypted", "damaged", "invalid-input", "no-text", "unsupported"];
const SIGNATURES = { pdf: [0x25, 0x50, 0x44, 0x46], docx: [0x50, 0x4b, 0x03, 0x04] };

export interface ServerResult { blob: Blob; pages: number | null; header: (name: string) => string | null }

/** Uploads one file, waits for the converted file and checks that it really is the expected format. */
export function convertOnServer(
  path: "/convert/office-to-pdf" | "/convert/pdf-to-docx",
  file: File,
  ctx: RunContext,
  expect: keyof typeof SIGNATURES,
  fields: Record<string, string> = {},
): Promise<ServerResult> {
  return new Promise((resolve, reject) => {
    if (!hasServer()) return reject(new PdfError("unsupported", "No conversion server is set up for this site."));
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const done = (fn: () => void) => { ctx.signal.removeEventListener("abort", abort); fn(); };
    ctx.signal.addEventListener("abort", abort);
    xhr.open("POST", CONVERSION_SERVER + path);
    xhr.responseType = "blob";
    xhr.upload.onprogress = (e) => e.lengthComputable && ctx.progress((e.loaded / e.total) * 0.4, "Uploading");
    xhr.upload.onload = () => ctx.progress(null, "Converting on the server");
    xhr.onabort = () => done(() => reject(new PdfError("cancelled", "Cancelled.")));
    xhr.onerror = xhr.ontimeout = () =>
      done(() => reject(new PdfError("failed", "The conversion server could not be reached. Check your connection and try again, or convert on this device instead.")));
    xhr.onload = async () => {
      const blob = xhr.response as Blob;
      if (xhr.status !== 200) {
        let code: PdfErrorCode = "failed";
        let message = xhr.status === 413 ? "This file is too large for the conversion server." : "The conversion server could not convert this file.";
        try {
          const body = JSON.parse(await blob.text());
          if (typeof body.message === "string") message = body.message;
          if (KNOWN.includes(body.code)) code = body.code;
        } catch { /* keep the generic message */ }
        return done(() => reject(new PdfError(code, message)));
      }
      const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      if (!SIGNATURES[expect].every((b, i) => head[i] === b)) {
        return done(() => reject(new PdfError("failed", "The conversion server returned a file that is not valid. Nothing was saved.")));
      }
      const pages = Number(xhr.getResponseHeader("X-Pages"));
      done(() => resolve({ blob, pages: Number.isFinite(pages) && pages > 0 ? pages : null, header: (n) => xhr.getResponseHeader(n) }));
    };
    const body = new FormData();
    body.append("file", file, file.name);
    for (const [k, v] of Object.entries(fields)) body.append(k, v);
    xhr.send(body);
  });
}
