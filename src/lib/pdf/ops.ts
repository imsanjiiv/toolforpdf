// Every PDF job the tools can run. Jobs are plain functions of (payload, context) so the same code
// runs inside the Web Worker in the app and directly in automated tests.
import { PDFDocument } from "pdf-lib";
import { PdfError } from "./errors";
import { toRangeString } from "./pages";
import { isEncrypted, Qpdf, qrun, requiresPassword } from "./qpdf";
import { canRecompressImages, IMAGE_PRESETS, recompressImages } from "./compressImages";
import * as layout from "./layout";

export interface OpContext {
  qpdf(): Promise<Qpdf>;
  progress(value: number, label?: string): void;
}

export interface OpResult {
  files: Uint8Array[];
  info?: Record<string, any>;
}

const ENCRYPTED_MSG = "This PDF is password protected. Remove the password with Unlock PDF first.";
const IN = "/in.pdf";
const OUT = "/out.pdf";

function openPlain(q: Qpdf, bytes: Uint8Array, path = IN) {
  q.write(path, bytes);
  if (isEncrypted(q, path)) throw new PdfError("encrypted", ENCRYPTED_MSG);
}

/** Reports qpdf's own write progress (it prints "write progress: N%"). */
const writeProgress = (ctx: OpContext, from: number, to: number, label?: string) => (line: string) => {
  const m = line.match(/write progress: (\d+)%/);
  if (m) ctx.progress(from + ((to - from) * Number(m[1])) / 100, label);
};

function pageCount(q: Qpdf, path: string): number {
  const r = qrun(q, ["--show-npages", path]);
  const n = Number(r.lines.find((l) => /^\d+$/.test(l.trim())));
  if (!n) throw new PdfError("damaged", "This PDF has no readable pages.");
  return n;
}

function take(q: Qpdf, path = OUT): Uint8Array {
  if (!q.exists(path)) throw new PdfError("failed", "No output was produced.");
  const out = q.read(path).slice();
  q.remove(path);
  if (out.length < 32) throw new PdfError("failed", "The output file came out empty.");
  return out;
}

export const ops = {
  /** Number of pages and whether the file is encrypted. Never throws for an encrypted file. */
  async inspect(p: { file: Uint8Array }, ctx: OpContext): Promise<OpResult> {
    const q = await ctx.qpdf();
    q.write(IN, p.file);
    const encrypted = isEncrypted(q, IN);
    if (encrypted && requiresPassword(q, IN)) return { files: [], info: { encrypted: true, needsPassword: true } };
    return { files: [], info: { encrypted, needsPassword: false, pages: pageCount(q, IN) } };
  },

  async merge(p: { files: Uint8Array[] }, ctx: OpContext): Promise<OpResult> {
    if (p.files.length < 2) throw new PdfError("invalid-input", "Add at least two PDFs to merge.");
    const q = await ctx.qpdf();
    const paths = p.files.map((bytes, i) => {
      const path = `/in${i}.pdf`;
      try {
        openPlain(q, bytes, path);
        pageCount(q, path);
      } catch (e) {
        if (e instanceof PdfError) e.message = `File ${i + 1}: ${e.message}`;
        throw e;
      }
      ctx.progress(0.3 * ((i + 1) / p.files.length), "Reading files");
      return path;
    });
    qrun(q, ["--empty", "--pages", ...paths.flatMap((x) => [x, "1-z"]), "--", "--progress", OUT], writeProgress(ctx, 0.3, 1, "Merging"));
    return { files: [take(q)] };
  },

  /** One output per group of 1-based page numbers, in the order given (split, extract, remove, reorder). */
  async pick(p: { file: Uint8Array; groups: number[][] }, ctx: OpContext): Promise<OpResult> {
    const q = await ctx.qpdf();
    openPlain(q, p.file);
    const total = pageCount(q, IN);
    const files: Uint8Array[] = [];
    p.groups.forEach((group, i) => {
      if (!group.length) throw new PdfError("invalid-input", "Select at least one page.");
      if (group.some((n) => !Number.isInteger(n) || n < 1 || n > total)) {
        throw new PdfError("invalid-input", `Pages must be between 1 and ${total}.`);
      }
      qrun(q, [IN, "--pages", ".", toRangeString(group), "--", OUT]);
      files.push(take(q));
      ctx.progress((i + 1) / p.groups.length);
    });
    return { files };
  },

  /** `turns[i]` is the clockwise rotation (0/90/180/270) to add to page i+1. */
  async rotate(p: { file: Uint8Array; turns: number[] }, ctx: OpContext): Promise<OpResult> {
    const q = await ctx.qpdf();
    openPlain(q, p.file);
    const args = rotateArgs(p.turns);
    if (!args.length) throw new PdfError("invalid-input", "Rotate at least one page first.");
    qrun(q, [IN, ...args, "--progress", OUT], writeProgress(ctx, 0, 1));
    return { files: [take(q)] };
  },

  /** Reorders/removes pages and applies extra rotation: `pages` lists the kept pages in their new order. */
  async organize(p: { file: Uint8Array; pages: { page: number; turn: number }[] }, ctx: OpContext): Promise<OpResult> {
    if (!p.pages.length) throw new PdfError("invalid-input", "Keep at least one page.");
    const q = await ctx.qpdf();
    openPlain(q, p.file);
    qrun(q, [IN, "--pages", ".", toRangeString(p.pages.map((x) => x.page)), "--", "/step.pdf"]);
    ctx.progress(0.5);
    const args = rotateArgs(p.pages.map((x) => x.turn));
    if (!args.length) return { files: [take(q, "/step.pdf")] };
    qrun(q, ["/step.pdf", ...args, OUT]);
    q.remove("/step.pdf");
    return { files: [take(q)] };
  },

  /** Real PDF encryption (AES-256). The result cannot be opened without the password. */
  async protect(p: { file: Uint8Array; password: string }, ctx: OpContext): Promise<OpResult> {
    if (p.password.length < 6) throw new PdfError("invalid-input", "Use a password of at least 6 characters.");
    const q = await ctx.qpdf();
    q.write(IN, p.file);
    if (isEncrypted(q, IN)) throw new PdfError("encrypted", "This PDF is already password protected. Unlock it first to set a new password.");
    qrun(q, [IN, "--encrypt", `--user-password=${p.password}`, `--owner-password=${p.password}`, "--bits=256", "--", "--progress", OUT], writeProgress(ctx, 0, 0.9));
    // Verify the result before handing it over: it must be encrypted and must refuse to open without the password.
    if (!isEncrypted(q, OUT) || !requiresPassword(q, OUT)) {
      q.remove(OUT);
      throw new PdfError("failed", "The file could not be protected. Nothing was saved.");
    }
    return { files: [take(q)], info: { cipher: "AES-256" } };
  },

  /** Removes encryption when given the document's own password. */
  async unlock(p: { file: Uint8Array; password: string }, ctx: OpContext): Promise<OpResult> {
    const q = await ctx.qpdf();
    q.write(IN, p.file);
    if (!isEncrypted(q, IN)) {
      qrun(q, ["--show-npages", IN]);
      throw new PdfError("not-encrypted", "This PDF is not password protected, so there is nothing to unlock.");
    }
    if (!p.password) throw new PdfError("invalid-password", "Enter the password for this PDF.");
    qrun(q, [`--password=${p.password}`, "--decrypt", IN, "--progress", OUT], writeProgress(ctx, 0, 0.9));
    if (isEncrypted(q, OUT)) {
      q.remove(OUT);
      throw new PdfError("failed", "The password could not be removed. Nothing was saved.");
    }
    return { files: [take(q)] };
  },

  /** Rebuilds the file structure. Falls back to a second parser when qpdf cannot recover the file. */
  async repair(p: { file: Uint8Array }, ctx: OpContext): Promise<OpResult> {
    const q = await ctx.qpdf();
    q.write(IN, p.file);
    if (isEncrypted(q, IN)) throw new PdfError("encrypted", ENCRYPTED_MSG);
    const res = q.exec([IN, OUT]);
    ctx.progress(0.6);
    if ((res.code === 0 || res.code === 3) && q.exists(OUT)) {
      const bytes = take(q);
      const pages = await countPages(bytes);
      if (pages > 0) return { files: [bytes], info: { pages, method: "qpdf", problems: res.lines.filter((l) => /WARNING/i.test(l)).length } };
    }
    q.remove(OUT);
    // Second attempt: the end of the file (trailer) is missing. Point qpdf at the document root ourselves.
    const patched = withRebuiltTrailer(p.file);
    if (patched) {
      q.write(IN, patched);
      const again = q.exec([IN, OUT]);
      if ((again.code === 0 || again.code === 3) && q.exists(OUT)) {
        const bytes = take(q);
        const pages = await countPages(bytes);
        if (pages > 0) return { files: [bytes], info: { pages, method: "trailer", problems: 1 } };
      }
      q.remove(OUT);
    }
    // Last attempt: a different, more forgiving parser.
    try {
      const src = await PDFDocument.load(p.file, { ignoreEncryption: true, throwOnInvalidObject: false, updateMetadata: false });
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, src.getPageIndices());
      copied.forEach((pg) => out.addPage(pg));
      if (!copied.length) throw new Error("no pages");
      return { files: [await out.save()], info: { pages: copied.length, method: "rebuild", problems: 1 } };
    } catch {
      throw new PdfError("damaged", "This file is too damaged to recover. No readable pages were found.");
    }
  },

  /**
   * lossless: restructures and recompresses streams — nothing visible changes.
   * light / balanced / strong: additionally downsamples and re-encodes embedded photos. Text stays text.
   */
  async compress(p: { file: Uint8Array; mode: "lossless" | "light" | "balanced" | "strong" }, ctx: OpContext): Promise<OpResult> {
    const q = await ctx.qpdf();
    openPlain(q, p.file);
    const before = p.file.length;
    let images = { found: 0, recompressed: 0, supported: true };
    let converted = false;
    if (p.mode !== "lossless") {
      // Step 1: let qpdf turn losslessly stored photos into JPEG where that is smaller.
      // Step 2: downscale and re-encode every JPEG photo. Text, fonts and drawings are not touched.
      let work = p.file;
      // A plain rewrite is the baseline, so "converted" is only reported when images really changed.
      const plain = q.exec([IN, "/plain.pdf"]);
      const baseline = (plain.code === 0 || plain.code === 3) && q.exists("/plain.pdf") ? take(q, "/plain.pdf").length : p.file.length;
      const pre = q.exec([IN, "--optimize-images", "/step.pdf"]);
      if ((pre.code === 0 || pre.code === 3) && q.exists("/step.pdf")) {
        work = take(q, "/step.pdf");
        converted = work.length < baseline * 0.98;
      }
      ctx.progress(0.15, "Recompressing images");
      if (!canRecompressImages()) {
        images.supported = false;
      } else {
        try {
          const r = await recompressImages(work, IMAGE_PRESETS[p.mode], (d, t) => ctx.progress(0.15 + 0.55 * (d / t), "Recompressing images"));
          work = r.bytes;
          images = r;
        } catch {
          images.supported = false;
        }
      }
      q.write(IN, work);
    }
    const args = [IN, "--object-streams=generate", "--compress-streams=y", "--recompress-flate", "--compression-level=9", "--progress", OUT];
    qrun(q, args, writeProgress(ctx, p.mode === "lossless" ? 0 : 0.7, 1, "Optimising structure"));
    const out = take(q);
    const info = { before, after: out.length, imagesFound: images.found, imagesRecompressed: images.recompressed, imagesConverted: converted, imageStepSupported: images.supported };
    // A result that is not smaller is not a result.
    if (out.length >= before) return { files: [], info: { ...info, after: before, noGain: true } };
    return { files: [out], info };
  },

  async watermark(p: { file: Uint8Array } & layout.WatermarkOptions, ctx: OpContext): Promise<OpResult> {
    ctx.progress(0.2);
    return { files: [await layout.watermark(p.file, p)] };
  },
  async pageNumbers(p: { file: Uint8Array } & layout.PageNumberOptions, ctx: OpContext): Promise<OpResult> {
    ctx.progress(0.2);
    return { files: [await layout.pageNumbers(p.file, p)] };
  },
  async crop(p: { file: Uint8Array; margins: layout.Margins[] }, ctx: OpContext): Promise<OpResult> {
    ctx.progress(0.2);
    return { files: [await layout.crop(p.file, p.margins)] };
  },
  async nup(p: { file: Uint8Array; layout: string }, ctx: OpContext): Promise<OpResult> {
    ctx.progress(0.2);
    return { files: [await layout.nup(p.file, p.layout)] };
  },
  async imagesToPdf(p: { images: Uint8Array[] } & layout.ImagesOptions, ctx: OpContext): Promise<OpResult> {
    return { files: [await layout.imagesToPdf(p.images, p, (d, t) => ctx.progress(d / t))] };
  },
  async placeImage(p: { file: Uint8Array; png: Uint8Array; page: number; anchor: layout.Anchor; width: number }, ctx: OpContext): Promise<OpResult> {
    ctx.progress(0.2);
    return { files: [await layout.placeImage(p.file, p.png, p)] };
  },
};

export type OpName = keyof typeof ops;

function rotateArgs(turns: number[]): string[] {
  const byAngle: Record<number, number[]> = {};
  turns.forEach((t, i) => {
    const a = (((t % 360) + 360) % 360);
    if (a) (byAngle[a] ??= []).push(i + 1);
  });
  return Object.entries(byAngle).map(([a, pages]) => `--rotate=+${a}:${toRangeString(pages)}`);
}

async function countPages(bytes: Uint8Array): Promise<number> {
  try {
    return (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount();
  } catch {
    return 0;
  }
}

/**
 * For a file whose tail (cross-reference table and trailer) was lost or corrupted: indexes every
 * "N G obj" in the bytes and appends a fresh table and a trailer naming the document catalog.
 */
export function withRebuiltTrailer(bytes: Uint8Array): Uint8Array | null {
  const text = new TextDecoder("latin1").decode(bytes);
  const objects = new Map<number, { offset: number; gen: number }>();
  for (const m of text.matchAll(/(^|[\r\n])(\d{1,10})[ \t]+(\d{1,5})[ \t]+obj\b/g)) {
    objects.set(Number(m[2]), { offset: m.index! + m[1].length, gen: Number(m[3]) });
  }
  const cat = text.search(/\/Type\s*\/Catalog\b/);
  if (cat < 0 || !objects.size) return null;
  let root: number | null = null;
  let best = -1;
  for (const [num, o] of objects) if (o.offset <= cat && o.offset > best) { best = o.offset; root = num; }
  if (root === null) return null;
  // A file cut off in the middle of its last object. A stream is closed at the point where the file
  // ends, with its length corrected, so the part that survived is kept; anything else is dropped.
  const lastOffset = Math.max(...[...objects.values()].map((o) => o.offset));
  const rest = text.slice(lastOffset);
  const ascii = (t: string) => Uint8Array.from(t, (c) => c.charCodeAt(0));
  let parts: Uint8Array[] = [bytes];
  if (!/\bendobj\b/.test(rest)) {
    const m = rest.match(/^(\d+[ \t]+\d+[ \t]+obj\s*<<[\s\S]*?>>\s*stream\r?\n)/);
    // eslint-disable-next-line no-control-regex
    if (m && /^[\x00-\x7f]*$/.test(m[1]) && /\/Length\s+\d+(?!\s+\d+\s+R)/.test(m[1]) && !/\bendstream\b/.test(rest)) {
      const data = bytes.subarray(lastOffset + m[1].length);
      parts = [bytes.subarray(0, lastOffset), ascii(m[1].replace(/\/Length\s+\d+/, `/Length ${data.length}`)), data, ascii("\nendstream\nendobj\n")];
    } else {
      for (const [num, o] of objects) if (o.offset === lastOffset && num !== root) objects.delete(num);
      parts = [bytes.subarray(0, lastOffset)];
    }
  }
  const start = parts.reduce((n, p) => n + p.length, 0) + 1;
  let xref = "\nxref\n0 1\n0000000000 65535 f \n";
  for (const [num, o] of [...objects].sort((a, b) => a[0] - b[0])) {
    xref += `${num} 1\n${String(o.offset).padStart(10, "0")} ${String(o.gen).padStart(5, "0")} n \n`;
  }
  const size = Math.max(...objects.keys()) + 1;
  xref += `trailer\n<< /Size ${size} /Root ${root} ${objects.get(root)!.gen} R >>\nstartxref\n${start}\n%%EOF\n`;
  parts.push(ascii(xref));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
