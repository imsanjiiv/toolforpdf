// Word (.docx) -> PDF on the device. The document is laid out by docx-preview, which keeps fonts,
// colours, tables, pictures, headers, footers, margins, page sizes and orientation, and the laid-out
// pages are written to the PDF as they look. No plain-text step is involved.
import { RunContext } from "@/hooks/use-job";
import { PdfError } from "@/lib/pdf/errors";
import { createStage } from "./htmlPdf";
import { pagesToPdf, VisualPage, VisualResult } from "./visualPdf";

// Metric-compatible stand-ins for common Office fonts that most devices do not have.
const STAGE_CSS = `
  html,body{margin:0;padding:0;background:#fff}
  @font-face{font-family:Calibri;src:local("Calibri"),local("Carlito"),local("Helvetica Neue"),local("Arial")}
  @font-face{font-family:Cambria;src:local("Cambria"),local("Caladea"),local("Georgia"),local("Times New Roman")}
  section.docx{background:#fff;overflow:visible!important;margin:0}
`;

// Bullets are stored as private characters of the Symbol and Wingdings fonts, which browsers do not have.
const BULLETS: Record<string, string> = { "\uf0b7": "•", "\uf0a7": "▪", "\uf0d8": "➢", "\uf076": "❖", "\uf0fc": "✓", "\uf0a8": "◆", "\uf02d": "–" };

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

/**
 * A section that starts on a new page gets an explicit page break at the end of the section before it.
 * Without it the layout engine keeps a new section, and its different page size, on the previous page.
 */
export function markSectionBreaks(xml: string): string {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return xml;
  const all = Array.from(doc.getElementsByTagNameNS(W, "sectPr"));
  let changed = false;
  all.forEach((sect, i) => {
    const pPr = sect.parentNode as Element | null;
    const next = all[i + 1];
    if (!next || pPr?.localName !== "pPr" || pPr.parentNode?.nodeName !== "w:p") return;
    const type = next.getElementsByTagNameNS(W, "type")[0]?.getAttributeNS(W, "val") ?? "nextPage";
    if (type === "continuous" || type === "nextColumn") return;
    const run = doc.createElementNS(W, "w:r");
    const br = doc.createElementNS(W, "w:br");
    br.setAttributeNS(W, "w:type", "page");
    run.appendChild(br);
    pPr.parentNode!.appendChild(run);
    changed = true;
  });
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

async function prepare(file: File): Promise<ArrayBuffer | Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  const entry = zip.file("word/document.xml");
  if (!entry) throw new Error("not a Word document");
  const xml = await entry.async("string");
  const marked = markSectionBreaks(xml);
  if (marked === xml) return file;
  zip.file("word/document.xml", marked);
  return zip.generateAsync({ type: "arraybuffer" });
}

export async function docxToPdf(file: File, ctx: RunContext): Promise<VisualResult> {
  ctx.progress(null, "Laying out the document");
  const { renderAsync } = await import("docx-preview");
  const stage = await createStage("", 1400, "", STAGE_CSS);
  try {
    const styles = stage.body.appendChild(stage.doc.createElement("div"));
    const body = stage.body.appendChild(stage.doc.createElement("div"));
    try {
      await renderAsync(await prepare(file), body, styles, {
        inWrapper: false,
        breakPages: true,
        ignoreLastRenderedPageBreak: false,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
        useBase64URL: true,
        experimental: true,
      });
    } catch {
      throw new PdfError("invalid-input", "This file could not be read as a Word document. It may be damaged or password protected.");
    }
    styles.querySelectorAll("style").forEach((s) => {
      s.textContent = (s.textContent ?? "").replace(/[\uf000-\uf0ff]/g, (c) => BULLETS[c] ?? "•");
    });
    await Promise.all(Array.from(stage.doc.images).map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = () => r(null); }))));
    await stage.doc.fonts?.ready;
    stage.frame.style.height = `${stage.doc.documentElement.scrollHeight + 50}px`;
    const pages: VisualPage[] = Array.from(body.querySelectorAll<HTMLElement>("section.docx"))
      .filter((el) => (el.textContent ?? "").trim() || el.querySelector("img,svg,table"))
      .map((el) => {
        const cs = stage.doc.defaultView!.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const min = parseFloat(cs.minHeight);
        return { el, widthPx: rect.width, heightPx: min > 50 ? min : rect.height, padTop: parseFloat(cs.paddingTop) || 0, padBottom: parseFloat(cs.paddingBottom) || 0 };
      });
    if (!pages.length) throw new PdfError("invalid-input", "This Word document has no content to convert.");
    return await pagesToPdf(pages, ctx);
  } finally {
    stage.dispose();
  }
}
