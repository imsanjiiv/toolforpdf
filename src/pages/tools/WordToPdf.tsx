import ToolShell from "@/components/tool/ToolShell";
import { htmlToPdf } from "@/lib/convert/htmlPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { PdfError } from "@/lib/pdf/errors";
import { plural, stem } from "@/lib/pdf/tool-helpers";

const WordToPdf = () => (
  <ToolShell
    accept={ACCEPT.docx}
    dropLabel="Select a Word document (.docx)"
    dropHint="Headings, paragraphs, lists, tables and pictures are converted."
    actionLabel="Convert to PDF"
    notice="The document is re-laid-out for A4, so page breaks and fonts will differ from Word. Headers, footers, footnotes, columns and text boxes are not converted. Documents in non-Latin scripts are converted as page images (the text is not selectable). The old .doc format is not supported — save it as .docx first."
    run={async ([input], ctx) => {
      ctx.progress(null, "Reading the document");
      const { default: mammoth } = await import("mammoth");
      let html: string;
      try {
        html = (await mammoth.convertToHtml({ arrayBuffer: await input.file.arrayBuffer() })).value;
      } catch {
        throw new PdfError("invalid-input", "This file could not be read as a Word document. It may be damaged or password protected.");
      }
      if (!html.trim()) throw new PdfError("invalid-input", "This Word document has no content to convert.");
      const res = await htmlToPdf(html, ctx);
      return {
        files: [{ name: `${stem(input.file)}.pdf`, blob: res.blob }],
        title: `PDF ready — ${plural(res.pages, "page")}`,
        detail: res.mode === "text" ? "Text in the PDF is selectable and searchable." : "This document uses characters outside the built-in PDF fonts, so pages were saved as images.",
      };
    }}
  />
);

export default WordToPdf;
