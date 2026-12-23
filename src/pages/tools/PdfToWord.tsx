import { useState } from "react";
import EngineChoice from "@/components/tool/EngineChoice";
import ToolShell from "@/components/tool/ToolShell";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { eachPage, SCANNED_MSG } from "@/lib/convert/fromPdf";
import type { OcrEngine } from "@/lib/convert/ocr";
import { editableDocx, layoutPage, PageLayout, richItems, VisualSheet, visualDocx } from "@/lib/convert/pdfDocx";
import { convertOnServer, Engine, hasServer, mayUpload } from "@/lib/convert/server";
import { ACCEPT } from "@/lib/pdf/accept";
import { PdfError } from "@/lib/pdf/errors";
import { canvasBlob, releaseCanvas, renderPage } from "@/lib/pdf/render";
import { plural, stem } from "@/lib/pdf/tool-helpers";
import { cn } from "@/lib/utils";

type Mode = "editable" | "visual";
const MODES: { value: Mode; name: string; text: string }[] = [
  { value: "editable", name: "Editable document", text: "Real paragraphs, text formatting, colours and tables you can edit. The layout is rebuilt, so it can differ from the PDF." },
  { value: "visual", name: "Preserve visual layout", text: "Looks exactly like the PDF, but every page is a picture: the text cannot be edited or searched in Word." },
];

const PdfToWord = () => {
  const [mode, setMode] = useState<Mode>("editable");
  const [ocr, setOcr] = useState(false);
  const [engine, setEngine] = useState<Engine>("device");
  const [consent, setConsent] = useState(false);
  const upload = mode === "editable" && mayUpload(engine, consent);
  const waiting = mode === "editable" && hasServer() && engine === "server" && !consent;

  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to convert to Word"
      dropHint="Choose an editable document or an exact visual copy."
      actionLabel="Convert to Word"
      canRun={!waiting}
      notice="A PDF stores the positions of letters, not paragraphs, tables or styles, so an editable document is always a reconstruction and will not match the original in every detail. Check the result against your PDF."
      run={async ([input], ctx) => {
        const name = `${stem(input.file)}.docx`;

        if (upload) {
          const res = await convertOnServer("/convert/pdf-to-docx", input.file, ctx, "docx", { ocr: String(ocr) });
          const recognised = Number(res.header("X-Ocr-Pages")) || 0;
          return {
            files: [{ name, blob: res.blob }],
            title: "Editable Word document ready",
            detail: `Converted on the conversion server${res.pages ? `, ${plural(res.pages, "page")}` : ""}, with text, tables and pictures rebuilt as editable content.${recognised ? ` Text was recognised on ${plural(recognised, "scanned page")}; recognition is not perfect.` : ""} Check the layout against the original.`,
          };
        }

        if (mode === "visual") {
          const sheets: VisualSheet[] = [];
          await eachPage(input.file, ctx, "Rendering page", async (page) => {
            const view = page.getViewport({ scale: 1 });
            const canvas = await renderPage(page, 2);
            const blob = await canvasBlob(canvas, "image/jpeg", 0.9);
            releaseCanvas(canvas);
            sheets.push({ width: view.width, height: view.height, jpeg: new Uint8Array(await blob.arrayBuffer()) });
          });
          ctx.progress(null, "Writing the document");
          return {
            files: [{ name, blob: await visualDocx(sheets) }],
            title: "Word document ready, pages as pictures",
            detail: `${plural(sheets.length, "page")} placed as full-page pictures. This document looks like your PDF but its text is not editable. Choose “Editable document” if you need to change the text.`,
          };
        }

        const pages: PageLayout[] = [];
        let engineOcr: OcrEngine | null = null;
        let withText = 0, recognised = 0, tables = 0;
        try {
          await eachPage(input.file, ctx, "Reading page", async (page, i) => {
            const view = page.getViewport({ scale: 1 });
            const canvas = await renderPage(page, 2);
            try {
              const items = await richItems(page, canvas, canvas.width / view.width);
              const chars = items.reduce((n, it) => n + it.str.replace(/\s/g, "").length, 0);
              let layout = layoutPage(chars >= 8 ? items : [], view.width, view.height);
              if (chars < 8 && ocr) {
                ctx.progress(null, `Recognising text on page ${i}`);
                engineOcr ??= await (await import("@/lib/convert/ocr")).startOcr();
                const lines = await engineOcr.read(canvas);
                const blocks: PageLayout["blocks"] = [];
                let current = "";
                // Blank lines separate paragraphs in the recognised text.
                for (const l of [...lines, ""]) {
                  if (l) current += (current ? " " : "") + l;
                  else if (current) { blocks.push({ kind: "para", align: "left", indent: 0, runs: [{ text: current, bold: false, italic: false, family: "Arial", size: 11 }] }); current = ""; }
                }
                layout = { width: view.width, height: view.height, margin: { top: 56, right: 56, bottom: 56, left: 56 }, blocks };
                if (blocks.length) recognised++;
              }
              if (layout.blocks.length) withText++;
              tables += layout.blocks.filter((b) => b.kind === "table").length;
              pages.push(layout);
            } finally {
              releaseCanvas(canvas);
            }
          });
        } finally {
          await (engineOcr as OcrEngine | null)?.close();
        }
        if (!withText) {
          throw new PdfError("no-text", ocr ? "No text could be recognised in this PDF." : `${SCANNED_MSG} Turn on “Recognise text in scanned pages”, or choose “Preserve visual layout”.`);
        }
        ctx.progress(null, "Writing the document");
        const empty = pages.length - withText;
        return {
          files: [{ name, blob: await editableDocx(pages) }],
          title: "Editable Word document ready",
          detail: [
            recognised ? `Text recognised on ${plural(recognised, "scanned page")}; recognition is not perfect.` : `Text rebuilt from ${plural(withText, "page")}${tables ? `, with ${plural(tables, "table")}` : ""}, keeping sizes, bold, italic, colours and page sizes.`,
            "Pictures and drawings are not included in this mode.",
            empty ? `${plural(empty, "page")} had no text and ${empty === 1 ? "is" : "are"} empty in the document.` : "",
          ].filter(Boolean).join(" "),
        };
      }}
    >
      {() => (
        <>
          <fieldset>
            <legend className="text-sm font-medium text-foreground">Conversion mode</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MODES.map((m) => (
                <label
                  key={m.value}
                  className={cn(
                    "cursor-pointer rounded-xl border-2 p-3 transition-smooth focus-within:ring-2 focus-within:ring-ring",
                    mode === m.value ? "border-primary bg-accent/50" : "border-border hover:border-primary/40",
                  )}
                >
                  <input type="radio" name="word-mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="sr-only" />
                  <span className="block text-sm font-semibold text-foreground">{m.name}</span>
                  <span className="mt-1 block text-xs leading-snug text-muted-foreground">{m.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {mode === "editable" && (
            <>
              <EngineChoice
                engine={engine} onEngine={setEngine} consent={consent} onConsent={setConsent}
                deviceText="Rebuilds text, formatting and simple tables. Pictures are left out."
                serverText="Rebuilds text, tables, pictures and columns with a layout-aware engine."
              />
              <div className="flex items-start gap-3">
                <Switch id="ocr" checked={ocr} onCheckedChange={setOcr} className="mt-0.5" />
                <div>
                  <Label htmlFor="ocr">Recognise text in scanned pages (OCR, English)</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    For pages that are pictures of text. Slower, and works best on clean, straight scans. {upload || engine === "server" && hasServer() ? "Recognition runs on the conversion server." : "On this device the first use downloads a 4 MB language model from the jsDelivr CDN; your PDF is still processed only on this device."}
                  </p>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </ToolShell>
  );
};

export default PdfToWord;
