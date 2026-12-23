import { PdfError } from "./errors";

/** Parses "1-3, 5, 8-10" into groups of 1-based page numbers. Throws on anything it cannot read. */
export function parseRangeGroups(input: string, total: number): number[][] {
  const parts = input.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) throw new PdfError("invalid-input", "Enter at least one page or range, for example 1-3, 5.");
  return parts.map((part) => {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw new PdfError("invalid-input", `"${part}" is not a page or range. Use something like 1-3, 5.`);
    const a = Number(m[1]);
    const b = m[2] === undefined ? a : Number(m[2]);
    if (a < 1 || b < 1 || a > total || b > total) {
      throw new PdfError("invalid-input", `"${part}" is outside this document (pages 1-${total}).`);
    }
    if (b < a) throw new PdfError("invalid-input", `"${part}" runs backwards. Write the smaller page first.`);
    const out: number[] = [];
    for (let i = a; i <= b; i++) out.push(i);
    return out;
  });
}

/** Same syntax, flattened to a sorted list without duplicates. */
export function parsePageList(input: string, total: number): number[] {
  return [...new Set(parseRangeGroups(input, total).flat())].sort((x, y) => x - y);
}

/** [1,2,3,5] -> "1-3,5" (order preserved, used for qpdf page selections). */
export function toRangeString(pages: number[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < pages.length) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    out.push(j > i ? `${pages[i]}-${pages[j]}` : `${pages[i]}`);
    i = j + 1;
  }
  return out.join(",");
}
