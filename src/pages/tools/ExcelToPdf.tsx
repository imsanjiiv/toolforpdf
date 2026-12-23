import { useState } from "react";
import EngineChoice from "@/components/tool/EngineChoice";
import ToolShell from "@/components/tool/ToolShell";
import { convertOnServer, Engine, hasServer, mayUpload } from "@/lib/convert/server";
import { checkAborted, RunContext } from "@/hooks/use-job";
import { A4_LANDSCAPE, addElementAsImages, createStage, isWinAnsi } from "@/lib/convert/htmlPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { PdfError } from "@/lib/pdf/errors";
import { escapeHtml } from "@/lib/pdf/files";
import { plural, stem } from "@/lib/pdf/tool-helpers";

const PAGE = A4_LANDSCAPE;
const FONT = 8;
const LINE = 10;
const PAD = 3;

/** Draws one sheet as real text. Wide sheets are split into groups of columns; long cells wrap, nothing is cut off. */
function drawSheet(pdf: any, name: string, rows: string[][], first: boolean, ctx: RunContext) {
  const avail = PAGE.width - 2 * PAGE.margin;
  const cols = Math.max(...rows.map((r) => r.length));
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(FONT);
  const widths = Array.from({ length: cols }, (_, c) => {
    let w = 28;
    for (const r of rows.slice(0, 300)) w = Math.max(w, pdf.getTextWidth(r[c] ?? "") + 2 * PAD + 2);
    return Math.min(w, 190);
  });
  const groups: number[][] = [[]];
  let used = 0;
  widths.forEach((w, c) => {
    if (used + w > avail && groups[groups.length - 1].length) { groups.push([]); used = 0; }
    groups[groups.length - 1].push(c);
    used += w;
  });

  groups.forEach((group, gi) => {
    let y = 0;
    const header = () => {
      if (!first) pdf.addPage([PAGE.width, PAGE.height], "landscape");
      first = false;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(20);
      pdf.text(groups.length > 1 ? `${name} (part ${gi + 1} of ${groups.length})` : name, PAGE.margin, PAGE.margin + 4);
      pdf.setFontSize(FONT);
      y = PAGE.margin + 16;
    };
    header();
    rows.forEach((row, ri) => {
      checkAborted(ctx.signal);
      pdf.setFont("helvetica", ri === 0 ? "bold" : "normal");
      const cells = group.map((c) => pdf.splitTextToSize(row[c] ?? "", widths[c] - 2 * PAD) as string[]);
      const lines = Math.max(1, ...cells.map((l) => l.length));
      // A single very tall row is capped to one page; anything taller would not fit anywhere.
      const h = Math.min(lines * LINE + 2 * PAD, PAGE.height - 2 * PAGE.margin - 16);
      if (y + h > PAGE.height - PAGE.margin) { header(); pdf.setFont("helvetica", ri === 0 ? "bold" : "normal"); }
      let x = PAGE.margin;
      group.forEach((c, k) => {
        if (ri === 0) { pdf.setFillColor(240, 240, 240); pdf.rect(x, y, widths[c], h, "F"); }
        pdf.setDrawColor(205);
        pdf.rect(x, y, widths[c], h);
        pdf.setTextColor(20);
        pdf.text(cells[k], x + PAD, y + PAD + FONT - 1);
        x += widths[c];
      });
      y += h;
    });
  });
}

const ExcelToPdf = () => {
  const [engine, setEngine] = useState<Engine>("device");
  const [consent, setConsent] = useState(false);
  return (
  <ToolShell
    canRun={!(hasServer() && engine === "server" && !consent)}
    accept={ACCEPT.sheet}
    dropLabel="Select a spreadsheet (.xlsx, .xls, .csv)"
    dropHint="Every worksheet is written as a table on landscape A4 pages."
    actionLabel="Convert to PDF"
    notice="Cell values are converted as they are displayed, in a plain table. Colours, fonts, merged cells, charts and images are not reproduced. Sheets too wide for one page continue on further pages. Sheets with non-Latin text are saved as page images."
    run={async ([input], ctx) => {
      if (mayUpload(engine, consent)) {
        const res = await convertOnServer("/convert/office-to-pdf", input.file, ctx, "pdf");
        return {
          files: [{ name: `${stem(input.file)}.pdf`, blob: res.blob }],
          title: res.pages ? `PDF ready, ${plural(res.pages, "page")}` : "PDF ready",
          detail: "Converted on the conversion server with LibreOffice, keeping cell colours, fonts, borders and merged cells. Your upload has been deleted from the server.",
        };
      }
      ctx.progress(null, "Reading the workbook");
      const XLSX = await import("xlsx");
      const { jsPDF } = await import("jspdf");
      let wb;
      try {
        wb = XLSX.read(new Uint8Array(await input.file.arrayBuffer()), { type: "array" });
      } catch {
        throw new PdfError("invalid-input", "This file could not be read as a spreadsheet. It may be damaged or password protected.");
      }
      const sheets = wb.SheetNames.map((name) => {
        const raw = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name], { header: 1, raw: false, defval: "", blankrows: false });
        const rows = raw.map((r) => r.map((v) => String(v ?? "")));
        const width = Math.max(0, ...rows.map((r) => { let n = r.length; while (n && !r[n - 1].trim()) n--; return n; }));
        return { name, rows: rows.map((r) => r.slice(0, width)).filter((r) => r.some((v) => v.trim())) };
      }).filter((s) => s.rows.length);
      if (!sheets.length) throw new PdfError("invalid-input", "This spreadsheet has no data to convert.");

      const pdf = new jsPDF({ unit: "pt", format: [PAGE.width, PAGE.height], orientation: "landscape", compress: true });
      let first = true, images = 0;
      for (let i = 0; i < sheets.length; i++) {
        const s = sheets[i];
        ctx.progress(i / sheets.length, `Writing sheet ${i + 1} of ${sheets.length}`);
        if (isWinAnsi(s.name + s.rows.flat().join(""))) {
          drawSheet(pdf, s.name, s.rows, first, ctx);
        } else {
          if (s.rows.length > 1500) throw new PdfError("unsupported", `Sheet “${s.name}” has non-Latin text and more than 1,500 rows, which is too large to convert as images in the browser.`);
          const table = `<h3>${escapeHtml(s.name)}</h3><table>${s.rows.map((r, ri) => `<tr>${r.map((v) => `<${ri ? "td" : "th"}>${escapeHtml(v)}</${ri ? "td" : "th"}>`).join("")}</tr>`).join("")}</table>`;
          const stage = await createStage(table, 1040, "body{font-size:9pt} th{background:#f0f0f0;text-align:left}");
          try { await addElementAsImages(pdf, stage.body, PAGE, ctx, first); } finally { stage.dispose(); }
          images++;
        }
        first = false;
      }
      return {
        files: [{ name: `${stem(input.file)}.pdf`, blob: pdf.output("blob") as Blob }],
        title: `PDF ready, ${plural(pdf.getNumberOfPages(), "page")}`,
        detail: `${plural(sheets.length, "worksheet")} converted${images ? `; ${images} saved as images because of non-Latin text` : ""}.`,
      };
    }}
  >
    {hasServer() ? () => (
      <EngineChoice
        engine={engine} onEngine={setEngine} consent={consent} onConsent={setConsent}
        deviceText="Writes the cell values as plain tables, without colours or fonts."
        serverText="Converted with LibreOffice, keeping colours, fonts, borders, merged cells and charts."
      />
    ) : undefined}
  </ToolShell>
  );
};

export default ExcelToPdf;
