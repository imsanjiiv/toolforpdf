// Grouping positioned PDF text into lines and cells. No pdf.js here, so it can be used and tested anywhere.
export interface TextItem { str: string; x: number; y: number; w: number; h: number }

/** Groups positioned text into reading-order lines; each line keeps its cells left to right. */
export function toLines(items: TextItem[]): TextItem[][] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    const tol = Math.max(2, (it.h || 10) * 0.45);
    if (last && Math.abs(last[0].y - it.y) <= tol) last.push(it);
    else lines.push([it]);
  }
  lines.forEach((l) => l.sort((a, b) => a.x - b.x));
  return lines;
}

/** Joins the cells of a line into a sentence, adding a space only where there is a visible gap. */
export function lineString(line: TextItem[]): string {
  let out = "";
  line.forEach((it, i) => {
    if (i > 0) {
      const prev = line[i - 1];
      const gap = it.x - (prev.x + prev.w);
      if (gap > (prev.h || 10) * 0.15 && !out.endsWith(" ") && !it.str.startsWith(" ")) out += " ";
    }
    out += it.str;
  });
  return out.replace(/\s+/g, " ").trim();
}

/** Splits a line into table cells wherever the horizontal gap is clearly wider than a word space. */
export function lineCells(line: TextItem[]): string[] {
  const cells: TextItem[][] = [];
  line.forEach((it, i) => {
    const prev = line[i - 1];
    if (prev && it.x - (prev.x + prev.w) <= Math.max(6, (prev.h || 10) * 0.9)) cells[cells.length - 1].push(it);
    else cells.push([it]);
  });
  return cells.map(lineString);
}
