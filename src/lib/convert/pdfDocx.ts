// PDF -> Word on the device. A PDF stores positioned letters, not paragraphs or tables, so the
// structure is inferred: lines are grouped into paragraphs, aligned columns into tables, and each
// run keeps its size, bold/italic, typeface family and colour. One Word section per PDF page keeps
// the page size, orientation and margins.
import type { PDFPageProxy } from "pdfjs-dist";
import { toLines } from "@/lib/pdf/textLayout";

export interface RichItem { str: string; x: number; y: number; w: number; h: number; bold: boolean; italic: boolean; family: string; color?: string }
export interface Run { text: string; bold: boolean; italic: boolean; family: string; size: number; color?: string }
export type Block =
  | { kind: "para"; runs: Run[]; align: "left" | "center" | "right"; indent: number }
  | { kind: "table"; rows: string[][]; size: number };
export interface PageLayout { width: number; height: number; margin: { top: number; right: number; bottom: number; left: number }; blocks: Block[] }

const familyOf = (name: string, generic: string) =>
  /courier|mono|consol/i.test(name) || /mono/i.test(generic) ? "Courier New"
    : /times|georgia|garamond|cambria|serif|roman|minion|palatino/i.test(name.replace(/sans.?serif/i, "")) || /^serif/i.test(generic) ? "Times New Roman"
      : "Arial";

/** Colour of the ink inside a box of the rendered page, or undefined for ordinary black text. */
function inkColor(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): string | undefined {
  const X = Math.max(0, Math.floor(x)), Y = Math.max(0, Math.floor(y));
  const W = Math.min(g.canvas.width - X, Math.ceil(w)), H = Math.min(g.canvas.height - Y, Math.ceil(h));
  if (W < 2 || H < 2) return undefined;
  const d = g.getImageData(X, Y, W, H).data;
  const count = new Map<number, number>();
  for (let i = 0; i < d.length; i += 4) { const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4); count.set(k, (count.get(k) ?? 0) + 1); }
  const bgKey = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const bg = [((bgKey >> 8) & 15) * 17, ((bgKey >> 4) & 15) * 17, (bgKey & 15) * 17];
  const dist = (i: number) => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]);
  let far = 0;
  for (let i = 0; i < d.length; i += 4) far = Math.max(far, dist(i));
  if (far < 90) return undefined;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (dist(i) > far * 0.8) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
  if (!n) return undefined;
  const c = [r / n, gr / n, b / n].map(Math.round);
  if (Math.max(...c) < 70) return undefined; // black or near black
  return c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

/** Text of a page with position, typeface and colour. `canvas` is the page rendered at `scale`. */
export async function richItems(page: PDFPageProxy, canvas: HTMLCanvasElement | null, scale: number): Promise<RichItem[]> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  try { await page.getOperatorList(); } catch { /* font names are a refinement */ }
  const g = canvas?.getContext("2d", { willReadFrequently: true }) ?? null;
  const fonts = new Map<string, { bold: boolean; italic: boolean; family: string }>();
  const fontOf = (id: string) => {
    if (!fonts.has(id)) {
      let name = "";
      try { name = String((page.commonObjs.get(id) as any)?.name ?? ""); } catch { /* not loaded */ }
      const generic = String((content.styles as any)[id]?.fontFamily ?? "");
      fonts.set(id, { bold: /bold|black|heavy|semibold|demi/i.test(name), italic: /italic|oblique/i.test(name), family: familyOf(name, generic) });
    }
    return fonts.get(id)!;
  };
  const out: RichItem[] = [];
  for (const it of content.items as any[]) {
    if (typeof it.str !== "string" || !it.str.trim()) continue;
    const [x, y] = viewport.convertToViewportPoint(it.transform[4], it.transform[5]);
    const h = Math.abs(it.height) || Math.hypot(it.transform[2], it.transform[3]);
    const w = Math.abs(it.width);
    out.push({ str: it.str, x, y, w, h, ...fontOf(it.fontName), color: g ? inkColor(g, x * scale, (y - h * 0.85) * scale, w * scale, h * scale) : undefined });
  }
  return out;
}

const sameStyle = (a: Run, b: Run) => a.bold === b.bold && a.italic === b.italic && a.family === b.family && a.color === b.color && Math.abs(a.size - b.size) < 0.6;

function runsOf(line: RichItem[]): Run[] {
  const runs: Run[] = [];
  line.forEach((it, i) => {
    const prev = line[i - 1];
    const gap = prev ? it.x - (prev.x + prev.w) : 0;
    const last = runs[runs.length - 1];
    const space = prev && gap > (prev.h || 10) * 0.15 && !last?.text.endsWith(" ") && !it.str.startsWith(" ") ? " " : "";
    const run: Run = { text: it.str.replace(/\s+/g, " "), bold: it.bold, italic: it.italic, family: it.family, size: Math.round(it.h * 2) / 2 || 11, color: it.color };
    if (last && sameStyle(last, run)) last.text += space + run.text;
    else { if (last) last.text += space; runs.push(run); }
  });
  return runs.filter((r) => r.text);
}

function cellsOf(line: RichItem[]): RichItem[][] {
  const cells: RichItem[][] = [];
  line.forEach((it, i) => {
    const prev = line[i - 1];
    if (prev && it.x - (prev.x + prev.w) <= Math.max(8, (prev.h || 10) * 1.2)) cells[cells.length - 1].push(it);
    else cells.push([it]);
  });
  return cells;
}

const textOf = (items: RichItem[]) => runsOf(items).map((r) => r.text).join("").trim();

/** Rebuilds paragraphs and tables from the positioned text of one page. */
export function layoutPage(items: RichItem[], width: number, height: number): PageLayout {
  const lines = toLines(items) as RichItem[][];
  const left = Math.min(width, ...items.map((i) => i.x));
  const right = Math.max(0, ...items.map((i) => i.x + i.w));
  const top = Math.min(height, ...items.map((i) => i.y - i.h));
  const bottom = Math.max(0, ...items.map((i) => i.y));
  const clamp = (v: number) => Math.max(18, Math.min(v, 144));
  const margin = { top: clamp(top), right: clamp(width - right), bottom: clamp(height - bottom), left: clamp(left) };
  const blocks: Block[] = [];
  const cells = lines.map(cellsOf);
  const aligned = (a: RichItem[][], b: RichItem[][]) => a.length >= 2 && a.length === b.length && a.every((c, k) => Math.abs(c[0].x - b[k][0].x) < 12 || Math.abs(c[c.length - 1].x + c[c.length - 1].w - (b[k][b[k].length - 1].x + b[k][b[k].length - 1].w)) < 12);

  let prev: { bottom: number; h: number; full: boolean; start: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    // A run of lines whose columns line up is a table.
    let end = i;
    while (end + 1 < lines.length && aligned(cells[end], cells[end + 1])) end++;
    if (end > i) {
      blocks.push({ kind: "table", rows: cells.slice(i, end + 1).map((row) => row.map(textOf)), size: Math.round(lines[i][0].h * 2) / 2 || 10 });
      i = end;
      prev = null;
      continue;
    }
    const line = lines[i];
    const runs = runsOf(line);
    if (!runs.length) continue;
    const h = Math.max(...line.map((it) => it.h)) || 11;
    const start = line[0].x;
    const stop = line[line.length - 1].x + line[line.length - 1].w;
    const full = stop > right - Math.max(24, (right - left) * 0.1);
    const last = blocks[blocks.length - 1];
    const joins = prev && last?.kind === "para" && prev.full && Math.abs(prev.h - h) < 1.5 && line[0].y - prev.bottom < h * 1.7 && Math.abs(start - left) < 4 + (prev.start - left);
    if (joins && last.kind === "para") {
      const tail = last.runs[last.runs.length - 1];
      tail.text += tail.text.endsWith("-") ? "" : " ";
      for (const r of runs) {
        const t = last.runs[last.runs.length - 1];
        if (sameStyle(t, r)) t.text += r.text; else last.runs.push(r);
      }
    } else {
      const centred = Math.abs((start + stop) / 2 - width / 2) < 4 && start - left > 12 && !full;
      const flushRight = !centred && right - stop < 3 && start - left > 40 && !full;
      blocks.push({ kind: "para", runs, align: centred ? "center" : flushRight ? "right" : "left", indent: centred || flushRight ? 0 : Math.max(0, start - margin.left) });
    }
    prev = { bottom: line[0].y, h, full, start };
  }
  return { width, height, margin, blocks };
}

export interface VisualSheet { width: number; height: number; jpeg: Uint8Array }

const tw = (pt: number) => Math.round(pt * 20);

/** Editable Word document: real paragraphs, runs and tables, one section per PDF page. */
export async function editableDocx(pages: PageLayout[]): Promise<Blob> {
  const { AlignmentType, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = await import("docx");
  const sections = pages.map((p) => ({
    properties: { page: { size: { width: tw(p.width), height: tw(p.height) }, margin: { top: tw(p.margin.top), right: tw(p.margin.right), bottom: tw(p.margin.bottom), left: tw(p.margin.left) } } },
    children: p.blocks.length
      ? p.blocks.map((b) =>
        b.kind === "table"
          ? new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: b.rows.map((row) => new TableRow({ children: row.map((text) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, size: Math.round(b.size * 2) })] })] })) })),
          })
          : new Paragraph({
            alignment: b.align === "center" ? AlignmentType.CENTER : b.align === "right" ? AlignmentType.RIGHT : AlignmentType.LEFT,
            indent: b.indent > 6 ? { left: tw(b.indent) } : undefined,
            spacing: { after: 100 },
            children: b.runs.map((r) => new TextRun({ text: r.text, bold: r.bold, italics: r.italic, font: r.family, color: r.color, size: Math.round(Math.min(72, Math.max(6, r.size)) * 2) })),
          }))
      : [new Paragraph({})],
  }));
  return Packer.toBlob(new Document({ sections }));
}

/** Visual-layout Word document: every page is one full-page picture. Looks the same, cannot be edited. */
export async function visualDocx(sheets: VisualSheet[]): Promise<Blob> {
  const { Document, ImageRun, Packer, Paragraph } = await import("docx");
  const px = (pt: number) => Math.floor((pt * 96) / 72);
  const sections = sheets.map((s) => ({
    properties: { page: { size: { width: tw(s.width), height: tw(s.height) }, margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 } } },
    children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [new ImageRun({ type: "jpg", data: s.jpeg, transformation: { width: px(s.width), height: px(s.height) - 3 } })] })],
  }));
  return Packer.toBlob(new Document({ sections }));
}
