import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { eachPage, SCANNED_MSG } from "@/lib/convert/fromPdf";
import type { OcrEngine } from "@/lib/convert/ocr";
import { ACCEPT } from "@/lib/pdf/accept";
import { PdfError } from "@/lib/pdf/errors";
import { lineString, pageText, releaseCanvas, renderPage, TextItem, toLines } from "@/lib/pdf/render";
import { plural, stem } from "@/lib/pdf/tool-helpers";

interface Para { text: string; size: number }

/** Joins wrapped lines back into paragraphs: a line that runs to the right edge continues in the next one. */
function paragraphs(lines: TextItem[][]): Para[] {
  const out: Para[] = [];
  const right = Math.max(0, ...lines.map((l) => l[l.length - 1].x + l[l.length - 1].w));
  let prev: { bottom: number; h: number; full: boolean } | null = null;
  for (const line of lines) {
    const text = lineString(line);
    if (!text) continue;
    const h = Math.max(...line.map((i) => i.h)) || 11;
    const end = line[line.length - 1].x + line[line.length - 1].w;
    const y = line[0].y;
    const joins = prev && prev.full && Math.abs(prev.h - h) < 1.5 && y - prev.bottom < h * 1.6;
    if (joins) {
      const last = out[out.length - 1];
      last.text += (last.text.endsWith("-") ? "" : " ") + text;
    } else out.push({ text, size: h });
    prev = { bottom: y, h, full: end > right * 0.9 };
  }
  return out;
}

const PdfToWord = () => {
  const [ocr, setOcr] = useState(false);
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to convert to Word"
      dropHint="The text of the PDF is rebuilt as an editable .docx document."
      actionLabel="Convert to Word"
      notice="This converts the text: paragraphs, reading order and font sizes. Images, tables, columns and exact positioning are not reproduced, because a PDF stores positions of letters rather than document structure."
      run={async ([input], ctx) => {
        const { Document, Packer, Paragraph, TextRun } = await import("docx");
        const blocks: InstanceType<typeof Paragraph>[] = [];
        let engine: OcrEngine | null = null;
        let withText = 0, recognised = 0;
        try {
          await eachPage(input.file, ctx, "Reading page", async (page, i) => {
            const text = await pageText(page);
            let paras: Para[] = [];
            if (text.chars >= 8) {
              paras = paragraphs(toLines(text.items));
            } else if (ocr) {
              ctx.progress(null, `Recognising text on page ${i}`);
              engine ??= await (await import("@/lib/convert/ocr")).startOcr();
              const canvas = await renderPage(page, 2);
              const lines = await engine.read(canvas);
              releaseCanvas(canvas);
              // Blank lines separate paragraphs in the recognised text.
              let current = "";
              for (const l of [...lines, ""]) {
                if (l) current += (current ? " " : "") + l;
                else if (current) { paras.push({ text: current, size: 11 }); current = ""; }
              }
              if (paras.length) recognised++;
            }
            if (paras.length) withText++;
            paras.forEach((p, k) =>
              blocks.push(new Paragraph({
                pageBreakBefore: k === 0 && blocks.length > 0,
                spacing: { after: 120 },
                children: [new TextRun({ text: p.text, size: Math.round(Math.min(48, Math.max(8, p.size)) * 2) })],
              })),
            );
          });
        } finally {
          await (engine as OcrEngine | null)?.close();
        }
        if (!blocks.length) {
          throw new PdfError("no-text", ocr ? "No text could be recognised in this PDF." : `${SCANNED_MSG} Turn on “Recognise text in scanned pages” and try again.`);
        }
        ctx.progress(null, "Writing the document");
        const blob = await Packer.toBlob(new Document({ sections: [{ children: blocks }] }));
        return {
          files: [{ name: `${stem(input.file)}.docx`, blob }],
          title: "Word document ready",
          detail: recognised
            ? `Text recognised on ${plural(recognised, "scanned page")}. Recognition is not perfect — check the result against the original.`
            : `Text taken from ${plural(withText, "page")}.`,
        };
      }}
    >
      {() => (
        <div className="flex items-start gap-3">
          <Switch id="ocr" checked={ocr} onCheckedChange={setOcr} className="mt-0.5" />
          <div>
            <Label htmlFor="ocr">Recognise text in scanned pages (OCR, English)</Label>
            <p className="mt-1 text-xs text-muted-foreground">
              For pages that are pictures of text. Slower, and works best on clean, straight scans. The first use downloads a 4 MB language model from the jsDelivr CDN; your PDF is still processed only on this device.
            </p>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default PdfToWord;
