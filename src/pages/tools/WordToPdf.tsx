import { useState } from "react";
import EngineChoice from "@/components/tool/EngineChoice";
import ToolShell from "@/components/tool/ToolShell";
import { docxToPdf } from "@/lib/convert/docxPdf";
import { convertOnServer, Engine, hasServer, mayUpload } from "@/lib/convert/server";
import { ACCEPT } from "@/lib/pdf/accept";
import { pdfBlob } from "@/lib/pdf/client";
import { plural, stem } from "@/lib/pdf/tool-helpers";

const WordToPdf = () => {
  const [engine, setEngine] = useState<Engine>("device");
  const [consent, setConsent] = useState(false);
  return (
    <ToolShell
      accept={ACCEPT.docx}
      dropLabel="Select a Word document (.docx)"
      dropHint="Fonts, colours, tables, pictures, headers, footers and page setup are kept."
      actionLabel="Convert to PDF"
      canRun={!(hasServer() && engine === "server" && !consent)}
      notice="On this device the document is laid out by the browser: colours, formatting, tables, pictures, headers, footers, margins, page sizes and orientation are kept, and the text stays selectable. Fonts that are not installed on your device are replaced by similar ones, so line and page breaks can differ slightly from Word. Shapes, charts and text boxes may be simplified. The old .doc format is not supported here, save it as .docx first."
      run={async ([input], ctx) => {
        const name = `${stem(input.file)}.pdf`;
        if (mayUpload(engine, consent)) {
          const res = await convertOnServer("/convert/office-to-pdf", input.file, ctx, "pdf");
          return {
            files: [{ name, blob: res.blob }],
            title: res.pages ? `PDF ready, ${plural(res.pages, "page")}` : "PDF ready",
            detail: "Converted on the conversion server with LibreOffice. Text is selectable and links work. Your upload has been deleted from the server.",
          };
        }
        const res = await docxToPdf(input.file, ctx);
        const notes = ["Pages keep the document's design, with selectable, searchable text."];
        if (res.unselectableWords) notes.push("Text in non-Latin scripts is shown correctly but cannot be selected.");
        if (res.overflowed) notes.push("The file does not say where some pages end, so page breaks were placed by this converter and may differ from Word.");
        return { files: [{ name, blob: pdfBlob(res.bytes) }], title: `PDF ready, ${plural(res.pages, "page")}`, detail: notes.join(" ") };
      }}
    >
      {hasServer() ? () => (
        <EngineChoice
          engine={engine} onEngine={setEngine} consent={consent} onConsent={setConsent}
          deviceText="Keeps the design and selectable text; fonts you do not have are substituted."
          serverText="Converted with LibreOffice for the closest match to Word, including shapes, columns and page breaks."
        />
      ) : undefined}
    </ToolShell>
  );
};

export default WordToPdf;
