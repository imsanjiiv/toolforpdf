import ToolShell from "@/components/tool/ToolShell";
import { eachPage, scannedError } from "@/lib/convert/fromPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { toGrid } from "@/lib/convert/pdfGrid";
import { pageText, toLines } from "@/lib/pdf/render";
import { plural, stem } from "@/lib/pdf/tool-helpers";

const PdfToExcel = () => (
  <ToolShell
    accept={ACCEPT.pdf}
    dropLabel="Select a PDF to convert to Excel"
    dropHint="Each page becomes a worksheet."
    actionLabel="Convert to Excel"
    notice="Rows and columns are worked out from where the text sits on the page. Clean tables convert well; merged cells, multi-line cells and tables without clear gaps may need tidying up. Scanned PDFs have no text to place in cells, use PDF to Word with text recognition for those."
    run={async ([input], ctx) => {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      let sheets = 0;
      await eachPage(input.file, ctx, "Reading page", async (page, i) => {
        const grid = toGrid(toLines((await pageText(page)).items));
        if (!grid.length) return;
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(grid), `Page ${i}`);
        sheets++;
      });
      if (!sheets) throw scannedError();
      const data = XLSX.write(wb, { type: "array", bookType: "xlsx" });
      const blob = new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      return { files: [{ name: `${stem(input.file)}.xlsx`, blob }], title: "Excel workbook ready", detail: `${plural(sheets, "worksheet")}, one per page with text.` };
    }}
  />
);

export default PdfToExcel;
