// HTML -> PDF, shared by the Word, Excel, PowerPoint and HTML converters.
// Two paths:
//   text  — jsPDF writes real, selectable text with its built-in fonts (Latin scripts only)
//   image — the laid-out HTML is captured as page images (any script, text not selectable)
// "auto" picks text when every character can be written with the built-in fonts.
import type { PDFRawStream as RawStream } from "pdf-lib";
import { PdfError } from "@/lib/pdf/errors";
import { breathe, checkAborted, RunContext } from "@/hooks/use-job";

const CP1252_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";

/** True when the built-in PDF fonts (WinAnsi encoding) can write every character. */
export function isWinAnsi(text: string): boolean {
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c === 9 || c === 10 || c === 13) continue;
    if (c >= 0x20 && c <= 0x7e) continue;
    if (c >= 0xa0 && c <= 0xff) continue;
    if (CP1252_EXTRA.includes(ch)) continue;
    return false;
  }
  return true;
}

/** Removes anything that could run code or load a page: scripts, frames, event handlers, javascript: links. */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,iframe,frame,object,embed,link,meta,base,form,noscript").forEach((n) => n.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const a of [...el.attributes]) {
      const name = a.name.toLowerCase();
      if (name.startsWith("on") || name === "srcdoc") el.removeAttribute(a.name);
      else if (["href", "src", "xlink:href", "action", "formaction"].includes(name) && /^\s*(javascript|vbscript):/i.test(a.value)) el.removeAttribute(a.name);
    }
  });
  const styles = [...doc.querySelectorAll("style")].map((s) => s.outerHTML).join("");
  doc.body.querySelectorAll("style").forEach((s) => s.remove());
  return styles + doc.body.innerHTML;
}

export interface Stage { doc: Document; body: HTMLElement; frame: HTMLIFrameElement; dispose(): void }

const BASE_CSS = `
  html,body{margin:0;padding:0;background:#fff;color:#111}
  body{display:flow-root;font-family:Helvetica,Arial,sans-serif;font-size:12pt;line-height:1.5;word-wrap:break-word;overflow-wrap:anywhere}
  img{max-width:100%;height:auto} table{border-collapse:collapse;max-width:100%} td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top}
  h1{font-size:22pt} h2{font-size:17pt} h3{font-size:14pt} p{margin:0 0 8pt} pre{white-space:pre-wrap}
`;

/**
 * Lays the HTML out in a hidden, script-less frame so its styles cannot touch the app and it cannot run code.
 * The caller must call dispose().
 */
export async function createStage(html: string, widthPx: number, extraCss = "", baseCss = BASE_CSS): Promise<Stage> {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${widthPx}px;height:1000px;border:0;visibility:hidden`;
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><style data-base>${baseCss}${extraCss}</style></head><body>${sanitizeHtml(html)}</body></html>`);
  doc.close();
  // Wait for images so the layout is final before anything is measured.
  await Promise.all(
    [...doc.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = () => r(null); }))),
  );
  frame.style.height = `${Math.max(1000, doc.documentElement.scrollHeight)}px`;
  return { doc, body: doc.body, frame, dispose: () => frame.remove() };
}

// The text path lays the content out inside the app's own document, so its rules are scoped to
// .pdf-root and restate what the app's CSS reset removes (heading sizes, list markers, table borders).
const TEXT_CSS = `
  .pdf-root{font-family:Helvetica,Arial,sans-serif;font-size:12pt;line-height:1.5;color:#111;background:#fff;overflow-wrap:anywhere}
  .pdf-root h1{font-size:22pt;font-weight:700;line-height:1.25;margin:0 0 10pt}
  .pdf-root h2{font-size:17pt;font-weight:700;line-height:1.3;margin:6pt 0 8pt}
  .pdf-root h3,.pdf-root h4,.pdf-root h5,.pdf-root h6{font-size:13pt;font-weight:700;margin:6pt 0 6pt}
  .pdf-root p{margin:0 0 8pt}
  .pdf-root ul{list-style:disc;padding-left:22pt;margin:0 0 8pt}
  .pdf-root ol{list-style:decimal;padding-left:22pt;margin:0 0 8pt}
  .pdf-root table{border-collapse:collapse;margin:0 0 10pt;max-width:100%}
  .pdf-root td,.pdf-root th{border:1px solid #999;padding:3pt 6pt;vertical-align:top;text-align:left}
  .pdf-root th,.pdf-root b,.pdf-root strong{font-weight:700}
  .pdf-root i,.pdf-root em{font-style:italic}
  .pdf-root a{color:#0645ad;text-decoration:underline}
  .pdf-root img{max-width:100%;height:auto}
  .pdf-root pre,.pdf-root code{font-family:Courier,monospace;white-space:pre-wrap}
`;

export interface PageSpec { width: number; height: number; margin: number }
export const A4_PORTRAIT: PageSpec = { width: 595.28, height: 841.89, margin: 40 };
export const A4_LANDSCAPE: PageSpec = { width: 841.89, height: 595.28, margin: 32 };

/**
 * Captures an element as page images and appends them to the PDF. Pages break between blocks
 * (paragraphs, rows, images) where possible so that lines of text are not cut in half.
 */
export async function addElementAsImages(pdf: any, el: HTMLElement, page: PageSpec, ctx: RunContext, firstPage: boolean): Promise<number> {
  const { default: html2canvas } = await import("html2canvas");
  const contentW = page.width - 2 * page.margin;
  const contentH = page.height - 2 * page.margin;
  const pxPerPt = el.scrollWidth / contentW;
  const pageHpx = contentH * pxPerPt;
  const total = el.scrollHeight;
  const top = el.getBoundingClientRect().top;
  const bottoms = [...el.querySelectorAll("p,li,tr,h1,h2,h3,h4,h5,h6,img,pre,blockquote,div,section")]
    .map((n) => n.getBoundingClientRect().bottom - top)
    .filter((b) => b > 0)
    .sort((a, b) => a - b);
  let y = 0;
  let pages = 0;
  while (y < total - 1) {
    checkAborted(ctx.signal);
    const target = Math.min(total, y + pageHpx);
    let cut = target;
    if (target < total) {
      const candidates = bottoms.filter((b) => b > y + pageHpx * 0.5 && b <= target);
      if (candidates.length) cut = candidates[candidates.length - 1];
    }
    const canvas = await html2canvas(el, { x: 0, y, width: el.scrollWidth, height: cut - y, scale: 2, backgroundColor: "#ffffff", logging: false, windowWidth: el.scrollWidth });
    if (!firstPage || pages > 0) pdf.addPage([page.width, page.height], page.width > page.height ? "landscape" : "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", page.margin, page.margin, contentW, (cut - y) / pxPerPt, undefined, "FAST");
    canvas.width = canvas.height = 0;
    pages++;
    y = cut;
    ctx.progress(Math.min(0.98, y / total), "Rendering pages");
    await breathe();
  }
  return pages;
}

export interface HtmlPdfResult { blob: Blob; mode: "text" | "image"; pages: number }

/** Converts an HTML fragment to an A4 PDF. Throws when there is nothing visible to convert. */
export async function htmlToPdf(html: string, ctx: RunContext, opts: { page?: PageSpec; mode?: "auto" | "text" | "image"; css?: string } = {}): Promise<HtmlPdfResult> {
  const page = opts.page ?? A4_PORTRAIT;
  const { jsPDF } = await import("jspdf");
  const contentW = page.width - 2 * page.margin;
  // 96 CSS px per inch against 72 pt per inch.
  const stage = await createStage(html, Math.round((contentW * 96) / 72), opts.css);
  try {
    const text = stage.body.innerText ?? stage.body.textContent ?? "";
    if (!text.trim() && !stage.doc.images.length) {
      throw new PdfError("invalid-input", "There is no visible content to convert.");
    }
    // Custom CSS asks for an exact look, which only the image path can honour.
    const styled = stage.doc.querySelector("style:not([data-base])") !== null;
    const mode = opts.mode && opts.mode !== "auto" ? opts.mode : isWinAnsi(text) && !styled ? "text" : "image";
    const orientation = page.width > page.height ? "landscape" : "portrait";
    const pdf = new jsPDF({ unit: "pt", format: [page.width, page.height], orientation, compress: true });
    checkAborted(ctx.signal);
    if (mode === "text") {
      ctx.progress(null, "Writing pages");
      const root = stage.doc.createElement("div");
      root.className = "pdf-root";
      root.style.width = `${stage.body.scrollWidth}px`;
      root.innerHTML = stage.body.innerHTML;
      root.querySelectorAll("style").forEach((n) => n.remove());
      root.insertAdjacentHTML("afterbegin", `<style>${TEXT_CSS}</style>`);
      await pdf.html(root, {
        x: 0,
        y: 0,
        width: contentW,
        windowWidth: stage.body.scrollWidth,
        autoPaging: "text",
        margin: [page.margin, page.margin, page.margin, page.margin],
        html2canvas: { logging: false },
      });
    } else {
      await addElementAsImages(pdf, stage.body, page, ctx, true);
    }
    checkAborted(ctx.signal);
    const pages = pdf.getNumberOfPages();
    if (mode === "image") return { blob: pdf.output("blob") as Blob, mode, pages };
    const fixed = await balanceGraphicsState(new Uint8Array(pdf.output("arraybuffer") as ArrayBuffer));
    return { blob: new Blob([fixed as BlobPart], { type: "application/pdf" }), mode, pages };
  } finally {
    stage.dispose();
  }
}

/**
 * jsPDF's HTML renderer can leave a page's save/restore operators (q / Q) unbalanced when content
 * flows onto a new page. Strict PDF readers report that as a page error, so each page is rebalanced.
 */
export async function balanceGraphicsState(bytes: Uint8Array): Promise<Uint8Array> {
  const { decodePDFRawStream, PDFArray, PDFDocument, PDFName, PDFRawStream } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  let changed = false;
  for (const page of doc.getPages()) {
    const contents = page.node.lookup(PDFName.of("Contents"));
    const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
    if (!streams.every((x) => x instanceof PDFRawStream)) continue;
    const text = streams.map((x) => new TextDecoder("latin1").decode(decodePDFRawStream(x as RawStream).decode())).join("\n");
    let depth = 0, lowest = 0;
    for (const line of text.split("\n")) {
      const op = line.trim();
      if (op === "q") depth++;
      else if (op === "Q") lowest = Math.min(lowest, --depth);
    }
    const open = -lowest;
    const close = depth + open;
    if (!open && !close) continue;
    const fixed = "q\n".repeat(open) + text + "\nQ".repeat(close) + "\n";
    page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(Uint8Array.from(fixed, (c) => c.charCodeAt(0)))));
    changed = true;
  }
  return changed ? doc.save() : bytes;
}
