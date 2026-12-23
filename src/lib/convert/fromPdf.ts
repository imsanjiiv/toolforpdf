// Shared plumbing for the "PDF to ..." converters.
import { breathe, checkAborted, RunContext } from "@/hooks/use-job";
import { PdfError } from "@/lib/pdf/errors";
import { openPdf, PDFDocumentProxy, PDFPageProxy } from "@/lib/pdf/render";

/** Opens the PDF, visits each page with progress and cancellation, and always closes the document. */
export async function eachPage(file: File, ctx: RunContext, label: string, visit: (page: PDFPageProxy, index: number, doc: PDFDocumentProxy) => Promise<void>) {
  const doc = await openPdf(file);
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      checkAborted(ctx.signal);
      ctx.progress((i - 1) / doc.numPages, `${label} ${i} of ${doc.numPages}`);
      const page = await doc.getPage(i);
      await visit(page, i, doc);
      page.cleanup();
      await breathe();
    }
    return doc.numPages;
  } finally {
    await doc.destroy();
  }
}

export const SCANNED_MSG =
  "This PDF has no selectable text — it looks like a scan or a set of images, so there is nothing to convert as text.";

export const scannedError = () => new PdfError("no-text", SCANNED_MSG);
