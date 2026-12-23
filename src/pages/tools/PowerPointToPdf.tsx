import { useState } from "react";
import EngineChoice from "@/components/tool/EngineChoice";
import ToolShell from "@/components/tool/ToolShell";
import { convertOnServer, Engine, hasServer, mayUpload } from "@/lib/convert/server";
import { checkAborted } from "@/hooks/use-job";
import { addElementAsImages, createStage, isWinAnsi } from "@/lib/convert/htmlPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { PdfError } from "@/lib/pdf/errors";
import { escapeHtml } from "@/lib/pdf/files";
import { plural, stem } from "@/lib/pdf/tool-helpers";

interface Para { text: string; title: boolean; level: number }
const NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const NS_P = "http://schemas.openxmlformats.org/presentationml/2006/main";

function readSlide(xml: string): Para[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const out: Para[] = [];
  for (const shape of Array.from(doc.getElementsByTagNameNS(NS_P, "sp"))) {
    const ph = shape.getElementsByTagNameNS(NS_P, "ph")[0];
    const title = /title/i.test(ph?.getAttribute("type") ?? "");
    for (const p of Array.from(shape.getElementsByTagNameNS(NS_A, "p"))) {
      const text = Array.from(p.getElementsByTagNameNS(NS_A, "t")).map((t) => t.textContent ?? "").join("").trim();
      if (!text) continue;
      const level = Number(p.getElementsByTagNameNS(NS_A, "pPr")[0]?.getAttribute("lvl") ?? 0);
      out.push({ text, title, level });
    }
  }
  // Tables and grouped shapes keep their text in a:t outside p:sp.
  if (!out.length) {
    for (const p of Array.from(doc.getElementsByTagNameNS(NS_A, "p"))) {
      const text = Array.from(p.getElementsByTagNameNS(NS_A, "t")).map((t) => t.textContent ?? "").join("").trim();
      if (text) out.push({ text, title: false, level: 0 });
    }
  }
  return out;
}

const PowerPointToPdf = () => {
  const [engine, setEngine] = useState<Engine>("device");
  const [consent, setConsent] = useState(false);
  return (
  <ToolShell
    canRun={!(hasServer() && engine === "server" && !consent)}
    accept={ACCEPT.pptx}
    dropLabel="Select a PowerPoint file (.pptx)"
    dropHint="The text of every slide is written to a PDF page of the same shape."
    actionLabel="Convert to PDF"
    notice="Only the text of the slides is converted, titles and bullet points, in order. Pictures, backgrounds, charts, animations and the original positioning are not reproduced. For a PDF that looks exactly like your slides, use PowerPoint's own “Save as PDF”. The old .ppt format is not supported."
    run={async ([input], ctx) => {
      if (mayUpload(engine, consent)) {
        const res = await convertOnServer("/convert/office-to-pdf", input.file, ctx, "pdf");
        return {
          files: [{ name: `${stem(input.file)}.pdf`, blob: res.blob }],
          title: res.pages ? `PDF ready, ${plural(res.pages, "slide")}` : "PDF ready",
          detail: "Converted on the conversion server with LibreOffice, with pictures, backgrounds, shapes and positions. Your upload has been deleted from the server.",
        };
      }
      ctx.progress(null, "Reading the presentation");
      const { default: JSZip } = await import("jszip");
      const { jsPDF } = await import("jspdf");
      let zip;
      try {
        zip = await JSZip.loadAsync(input.file);
      } catch {
        throw new PdfError("invalid-input", "This file could not be read as a PowerPoint presentation.");
      }
      const names = Object.keys(zip.files)
        .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
        .sort((a, b) => Number(a.match(/(\d+)\.xml/)![1]) - Number(b.match(/(\d+)\.xml/)![1]));
      if (!names.length) throw new PdfError("invalid-input", "No slides were found in this file.");

      // Slide size in points (EMU / 12700); 16:9 when the file does not say.
      const pres = await zip.file("ppt/presentation.xml")?.async("string");
      const m = pres?.match(/<p:sldSz[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/);
      const W = m ? Number(m[1]) / 12700 : 960;
      const H = m ? Number(m[2]) / 12700 : 540;

      const slides: Para[][] = [];
      for (const n of names) slides.push(readSlide(await zip.file(n)!.async("string")));
      if (!slides.some((s) => s.length)) throw new PdfError("no-text", "These slides contain no text, only pictures or drawings, which this converter does not reproduce.");

      const orientation = W > H ? "landscape" : "portrait";
      const pdf = new jsPDF({ unit: "pt", format: [W, H], orientation, compress: true });
      const latin = isWinAnsi(slides.flat().map((p) => p.text).join(""));
      const margin = Math.round(W * 0.06);

      if (latin) {
        slides.forEach((paras, si) => {
          checkAborted(ctx.signal);
          if (si > 0) pdf.addPage([W, H], orientation);
          let y = margin + 24;
          if (!paras.length) {
            pdf.setFont("helvetica", "italic"); pdf.setFontSize(12); pdf.setTextColor(130);
            pdf.text(`Slide ${si + 1} has no text.`, margin, y);
          }
          for (const p of paras) {
            const size = p.title ? 28 : 16;
            const indent = p.title ? 0 : 18 * p.level;
            pdf.setFont("helvetica", p.title ? "bold" : "normal");
            pdf.setFontSize(size);
            pdf.setTextColor(p.title ? 20 : 55);
            const lines = pdf.splitTextToSize((p.title ? "" : "• ") + p.text, W - 2 * margin - indent) as string[];
            for (const line of lines) {
              // Text that does not fit continues on an extra page instead of being dropped.
              if (y > H - margin) { pdf.addPage([W, H], orientation); y = margin + 24; }
              pdf.text(line, margin + indent, y);
              y += size * 1.3;
            }
            y += size * 0.35;
          }
          ctx.progress((si + 1) / slides.length, "Writing slides");
        });
      } else {
        const px = (pt: number) => Math.round((pt * 96) / 72);
        const html = slides.map((paras, si) =>
          `<div class="slide">${paras.length ? paras.map((p) => (p.title ? `<h1>${escapeHtml(p.text)}</h1>` : `<p style="margin-left:${24 * p.level}px">• ${escapeHtml(p.text)}</p>`)).join("") : `<p class="none">Slide ${si + 1} has no text.</p>`}</div>`,
        ).join("");
        const stage = await createStage(html, px(W), `.slide{box-sizing:border-box;min-height:${px(H)}px;padding:${px(margin)}px} h1{font-size:28pt;margin:0 0 14pt} p{font-size:16pt;margin:0 0 8pt} .none{color:#888;font-style:italic}`);
        try { await addElementAsImages(pdf, stage.body, { width: W, height: H, margin: 0 }, ctx, true); } finally { stage.dispose(); }
      }
      return {
        files: [{ name: `${stem(input.file)}.pdf`, blob: pdf.output("blob") as Blob }],
        title: `PDF ready, ${plural(slides.length, "slide")}`,
        detail: latin ? "Slide text only; pictures and layout are not included." : "Slide text only, saved as page images because of non-Latin characters.",
      };
    }}
  >
    {hasServer() ? () => (
      <EngineChoice
        engine={engine} onEngine={setEngine} consent={consent} onConsent={setConsent}
        deviceText="Writes only the text of each slide, without pictures or layout."
        serverText="Converted with LibreOffice, keeping pictures, backgrounds, shapes and positions."
      />
    ) : undefined}
  </ToolShell>
  );
};

export default PowerPointToPdf;
