import ToolShell from "@/components/tool/ToolShell";
import { eachPage } from "@/lib/convert/fromPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { releaseCanvas, renderPage } from "@/lib/pdf/render";
import { plural, stem } from "@/lib/pdf/tool-helpers";

const PdfToPowerPoint = () => (
  <ToolShell
    accept={ACCEPT.pdf}
    dropLabel="Select a PDF to convert to PowerPoint"
    dropHint="Every page becomes one slide."
    actionLabel="Convert to PowerPoint"
    notice="Each slide is a picture of the page, so the deck looks exactly like the PDF — but the text on the slides cannot be edited in PowerPoint. A PDF does not contain the information needed to rebuild editable slides reliably."
    run={async ([input], ctx) => {
      const { default: PptxGenJS } = await import("pptxgenjs");
      const pptx = new PptxGenJS();
      let slideW = 0, slideH = 0;
      const pages = await eachPage(input.file, ctx, "Rendering page", async (page, i) => {
        const base = page.getViewport({ scale: 1 });
        if (i === 1) {
          // Slides take the shape of the first page (PowerPoint allows at most 56 inches per side).
          const k = Math.min(1, 56 / Math.max(base.width / 72, base.height / 72));
          slideW = (base.width / 72) * k;
          slideH = (base.height / 72) * k;
          pptx.defineLayout({ name: "PDF", width: slideW, height: slideH });
          pptx.layout = "PDF";
        }
        const canvas = await renderPage(page, 2);
        const data = canvas.toDataURL("image/jpeg", 0.88);
        releaseCanvas(canvas);
        const ar = base.width / base.height;
        let w = slideW, h = slideW / ar;
        if (h > slideH) { h = slideH; w = slideH * ar; }
        pptx.addSlide().addImage({ data, x: (slideW - w) / 2, y: (slideH - h) / 2, w, h });
      });
      ctx.progress(null, "Writing the presentation");
      const blob = (await pptx.write({ outputType: "blob" })) as Blob;
      return { files: [{ name: `${stem(input.file)}.pptx`, blob }], title: `${plural(pages, "slide")} created`, detail: "Slides are images of the pages; their text is not editable." };
    }}
  />
);

export default PdfToPowerPoint;
