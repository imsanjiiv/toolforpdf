// PDF text -> spreadsheet grid, shared by PDF to Excel.
import { lineString, TextItem } from "@/lib/pdf/textLayout";

/** Splits a line into cells (with their left edge) at gaps clearly wider than a word space. */
function cellsOf(line: TextItem[]): { x: number; text: string }[] {
  const groups: TextItem[][] = [];
  line.forEach((it, i) => {
    const prev = line[i - 1];
    if (prev && it.x - (prev.x + prev.w) <= Math.max(6, (prev.h || 10) * 0.9)) groups[groups.length - 1].push(it);
    else groups.push([it]);
  });
  return groups.map((g) => ({ x: g[0].x, text: lineString(g) })).filter((c) => c.text);
}

/** Lines up cells into columns by clustering their left edges. */
export function toGrid(lines: TextItem[][]): (string | number)[][] {
  const rows = lines.map(cellsOf).filter((r) => r.length);
  // Columns come from the rows that have several cells; headings and sentences on the same page
  // must not add columns of their own to the table.
  const tabular = rows.filter((r) => r.length > 1);
  const starts = (tabular.length ? tabular : rows).flat().map((c) => c.x).sort((a, b) => a - b);
  const columns: number[] = [];
  for (const x of starts) if (!columns.length || x - columns[columns.length - 1] > 12) columns.push(x);
  // A cell belongs to the last column that starts at or before it.
  const columnOf = (x: number) => {
    let best = 0;
    columns.forEach((c, i) => { if (c <= x + 0.5) best = i; });
    return best;
  };
  return rows.map((cells) => {
    const row: (string | number)[] = Array(columns.length).fill("");
    for (const c of cells) {
      const i = columnOf(c.x);
      row[i] = row[i] === "" ? c.text : `${row[i]} ${c.text}`;
    }
    // Plain numbers become numeric cells so they can be summed; anything else stays text.
    return row.map((v) => (typeof v === "string" && /^-?(0|[1-9]\d{0,2}(,\d{3})+|[1-9]\d*)(\.\d+)?$/.test(v) && v.length < 16 ? Number(v.replace(/,/g, "")) : v));
  });
}
