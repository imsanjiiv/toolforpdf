import ToolShell from "@/components/tool/ToolShell";
import { eachPage, scannedError } from "@/lib/convert/fromPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { lineString, pageText, TextItem, toLines } from "@/lib/pdf/render";
import { plural, stem } from "@/lib/pdf/tool-helpers";

/** Splits a line into cells (with their left edge) at gaps clearly wider than a word space. */
function cellsOf(line: TextItem[]): { x: number; text: string }[] {
  const groups: TextItem[][] = [];
  line.forEach((it, i) => {
    const prev = line[i - 1];
    if (prev && it.x - (prev.x + prev.w) <= Math.max(6, (prev.h || 10) * 0.9)) groups[groups.length - 1].push(it);
    else groups.push([it]);
  });
  return groups.map((g) => ({ x: g[0].x, text: lineString(g) })).filter((c) => c.text);
}

/** Lines up cells into columns by clustering their left edges. */
function toGrid(lines: TextItem[][]): (string | number)[][] {
  const rows = lines.map(cellsOf).filter((r) => r.length);
  const starts = rows.flat().map((c) => c.x).sort((a, b) => a - b);
  const columns: number[] = [];
  for (const x of starts) if (!columns.length || x - columns[columns.length - 1] > 12) columns.push(x);
  // A cell belongs to the last column that starts at or before it.
  const columnOf = (x: number) => {
    let best = 0;
    columns.forEach((c, i) => { if (c <= x + 0.5) best = i; });
    return best;
  };
  return rows.map((cells) => {
    const row: (string | number)[] = Array(columns.length).fill("");
    for (const c of cells) {
      const i = columnOf(c.x);
      row[i] = row[i] === "" ? c.text : `${row[i]} ${c.text}`;
    }
    // Plain numbers become numeric cells so they can be summed; anything else stays text.
    return row.map((v) => (typeof v === "string" && /^-?(0|[1-9]\d{0,2}(,\d{3})+|[1-9]\d*)(\.\d+)?$/.test(v) && v.length < 16 ? Number(v.replace(/,/g, "")) : v));
  });
}

const PdfToExcel = () => (
  <ToolShell
    accept={ACCEPT.pdf}
    dropLabel="Select a PDF to convert to Excel"
    dropHint="Each page becomes a worksheet."
    actionLabel="Convert to Excel"
    notice="Rows and columns are worked out from where the text sits on the page. Clean tables convert well; merged cells, multi-line cells and tables without clear gaps may need tidying up. Scanned PDFs have no text to place in cells — use PDF to Word with text recognition for those."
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
