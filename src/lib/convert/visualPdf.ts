// Laid-out pages (DOM elements) -> PDF that looks the same: each page is a picture of the layout
// with an invisible, selectable text layer and clickable links on top.
import { breathe, checkAborted, RunContext } from "@/hooks/use-job";
import { isWinAnsi } from "./htmlPdf";

const PT = 0.75; // points per CSS pixel

export interface Box { top: number; bottom: number }
export interface Slice { from: number; to: number; offset: number }

/**
 * Splits a block of `total` px into page slices. The first slice may use `first` px, later ones `rest` px
 * and are drawn `restOffset` px down the page (the top margin). A cut is moved up to the nearest safe
 * position so no line of text (`boxes`) is cut in half.
 */
export function planSlices(total: number, first: number, rest: number, restOffset: number, cuts: number[], boxes: Box[]): Slice[] {
  const out: Slice[] = [];
  const safe = [...new Set(cuts)].sort((a, b) => a - b);
  let y = 0;
  while (y < total - 1) {
    const room = out.length ? rest : first;
    const target = y + room;
    let to = Math.min(total, target);
    if (target < total) {
      const ok = safe.filter((c) => c > y + room * 0.35 && c <= target && !boxes.some((b) => b.top < c - 0.5 && b.bottom > c + 0.5));
      if (ok.length) to = ok[ok.length - 1];
    }
    out.push({ from: y, to, offset: out.length ? restOffset : 0 });
    y = to;
  }
  return out;
}

interface Word { text: string; left: number; top: number; width: number; height: number }
interface LinkBox { url: string; left: number; top: number; width: number; height: number }

function collect(el: HTMLElement) {
  const doc = el.ownerDocument;
  const origin = el.getBoundingClientRect();
  const words: Word[] = [];
  const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    for (const m of text.matchAll(/\S+/g)) {
      range.setStart(node, m.index!);
      range.setEnd(node, m.index! + m[0].length);
      const r = range.getClientRects()[0];
      if (r && r.width > 0.5 && r.height > 0.5) words.push({ text: m[0], left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });
    }
  }
  const links: LinkBox[] = [];
  el.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
    const url = a.getAttribute("href") ?? "";
    if (!/^(https?:|mailto:)/i.test(url)) return;
    for (const r of Array.from(a.getClientRects())) links.push({ url, left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });
  });
  const blocks = Array.from(el.querySelectorAll("p,li,tr,h1,h2,h3,h4,h5,h6,img,table")).map((n) => n.getBoundingClientRect().bottom - origin.top);
  const solid: Box[] = Array.from(el.querySelectorAll("img,svg,canvas,td,th")).map((n) => { const r = n.getBoundingClientRect(); return { top: r.top - origin.top, bottom: r.bottom - origin.top }; });
  return { words, links, blocks, solid };
}

const SCALE = 2;
const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.93)).finally(() => { canvas.width = canvas.height = 0; });

/**
 * Returns a function that pictures a horizontal strip of the element. The browser's own renderer is
 * used (the layout is drawn through an SVG image), which matches the screen exactly; browsers that
 * refuse to read such a picture back fall back to html2canvas.
 */
async function rasteriser(el: HTMLElement, widthPx: number): Promise<(y: number, h: number) => Promise<Blob | null>> {
  const doc = el.ownerDocument;
  const css = Array.from(doc.querySelectorAll("style")).map((s) => s.textContent ?? "").join("\n");
  const markup = new XMLSerializer().serializeToString(el);
  const native = async (y: number, h: number) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="margin-top:${-y}px;width:${widthPx}px;background:#fff"><style>${css.replace(/</g, "&lt;").replace(/&(?!lt;)/g, "&amp;")}</style>${markup}</div></foreignObject></svg>`;
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(widthPx * SCALE);
    canvas.height = Math.round(h * SCALE);
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    return toJpeg(canvas); // throws when the browser treats the picture as unreadable
  };
  let useNative = true;
  return async (y, h) => {
    if (useNative) {
      try { const b = await native(y, h); if (b) return b; } catch { /* fall through */ }
      useNative = false;
    }
    const { default: html2canvas } = await import("html2canvas");
    return toJpeg(await html2canvas(el, { x: 0, y, width: widthPx, height: h, scale: SCALE, backgroundColor: "#ffffff", logging: false, windowWidth: widthPx }));
  };
}

export interface VisualPage { el: HTMLElement; widthPx: number; heightPx: number; padTop: number; padBottom: number }
export interface VisualResult { bytes: Uint8Array; pages: number; unselectableWords: number; overflowed: number }

/** Writes the given laid-out pages into one PDF. A page taller than its paper is continued on further pages. */
export async function pagesToPdf(pages: VisualPage[], ctx: RunContext): Promise<VisualResult> {
  const { PDFDocument, PDFName, PDFString, StandardFonts } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let unselectable = 0, overflowed = 0, done = 0;

  for (const p of pages) {
    checkAborted(ctx.signal);
    const { words, links, blocks, solid } = collect(p.el);
    const total = Math.max(p.heightPx, p.el.scrollHeight);
    const fits = total <= p.heightPx + 2;
    if (!fits) overflowed++;
    const snap = await rasteriser(p.el, p.widthPx);

    // Each PDF page is built from strips of the layout: the body slice, plus the header and footer
    // repeated on every page when the content of one laid-out page runs over several sheets.
    let sheets: Slice[][];
    if (fits) {
      sheets = [[{ from: 0, to: p.heightPx, offset: 0 }]];
    } else {
      const top = p.el.getBoundingClientRect().top;
      const header = p.el.querySelector(":scope > header");
      const footer = p.el.querySelector(":scope > footer");
      const headerEnd = header ? header.getBoundingClientRect().bottom - top : 0;
      const bodyEnd = footer ? footer.getBoundingClientRect().top - top : total - p.padBottom;
      const tail = footer ? total - bodyEnd : p.padBottom; // height kept free at the foot of every sheet
      const lead = Math.max(p.padTop, headerEnd);
      const inBody = words.filter((w) => w.top + w.height <= bodyEnd + 0.5);
      const slices = planSlices(bodyEnd, p.heightPx - tail, p.heightPx - lead - tail, lead, [...blocks, ...inBody.map((w) => w.top + w.height)], inBody.map((w) => ({ top: w.top, bottom: w.top + w.height })));
      // A continuation sheet with nothing on it (trailing empty paragraphs) is not worth a page.
      const filled = (s: Slice) => [...inBody.map((w) => ({ top: w.top, bottom: w.top + w.height })), ...solid].some((b) => b.bottom > s.from + 1 && b.top < s.to - 1);
      sheets = slices.filter((s, i) => i === 0 || filled(s)).map((s, i) => [
        s,
        ...(header && i > 0 ? [{ from: 0, to: headerEnd, offset: 0 }] : []),
        ...(footer ? [{ from: bodyEnd, to: total, offset: p.heightPx - tail }] : []),
      ]);
    }

    const W = p.widthPx * PT, H = p.heightPx * PT;
    for (const parts of sheets) {
      checkAborted(ctx.signal);
      const page = pdf.addPage([W, H]);
      const annots = [];
      for (const s of parts) {
        const blob = await snap(s.from, s.to - s.from);
        if (!blob) throw new Error("page image");
        const image = await pdf.embedJpg(await blob.arrayBuffer());
        page.drawImage(image, { x: 0, y: H - (s.offset + (s.to - s.from)) * PT, width: W, height: (s.to - s.from) * PT });
        const yOf = (y: number) => H - (y - s.from + s.offset) * PT; // PDF y of a layout y
        for (const w of words) {
          if (w.top < s.from - 0.5 || w.top + w.height > s.to + 0.5) continue;
          if (!isWinAnsi(w.text)) { unselectable++; continue; }
          const size = Math.max(1, Math.min((w.width * PT) / font.widthOfTextAtSize(w.text, 1), w.height * PT * 1.3));
          page.drawText(w.text, { x: w.left * PT, y: yOf(w.top + w.height * 0.8), size, font, opacity: 0 });
        }
        for (const l of links) {
          if (l.top < s.from - 0.5 || l.top + l.height > s.to + 0.5) continue;
          annots.push(pdf.context.register(pdf.context.obj({
            Type: "Annot", Subtype: "Link", Border: [0, 0, 0],
            Rect: [l.left * PT, yOf(l.top + l.height), (l.left + l.width) * PT, yOf(l.top)],
            A: { Type: "Action", S: "URI", URI: PDFString.of(l.url) },
          })));
        }
      }
      if (annots.length) page.node.set(PDFName.of("Annots"), pdf.context.obj(annots));
      await breathe();
    }
    ctx.progress(++done / pages.length, `Rendering page ${done} of ${pages.length}`);
  }
  return { bytes: await pdf.save(), pages: pdf.getPageCount(), unselectableWords: unselectable, overflowed };
}
