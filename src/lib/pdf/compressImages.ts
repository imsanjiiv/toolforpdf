// Lossy compression that leaves text and vector graphics untouched: only embedded photos
// (JPEG image streams) are downscaled and re-encoded. Needs OffscreenCanvas, so it runs in the
// worker in a browser; where that is missing the step is skipped and reported.
import { decodePDFRawStream, PDFArray, PDFContext, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef } from "pdf-lib";

export interface ImagePreset { maxSide: number; quality: number }
export const IMAGE_PRESETS: Record<"light" | "balanced" | "strong", ImagePreset> = {
  light: { maxSide: 2600, quality: 0.86 },
  balanced: { maxSide: 1800, quality: 0.72 },
  strong: { maxSide: 1200, quality: 0.5 },
};

export interface ImagePassResult { bytes: Uint8Array; found: number; recompressed: number; supported: boolean }

export const canRecompressImages = () =>
  typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap !== "undefined";

const name = (d: PDFDict, key: string) => {
  const v = d.lookup(PDFName.of(key));
  return v instanceof PDFName ? v.decodeText() : undefined;
};

const WRAPPERS = ["ASCII85Decode", "ASCIIHexDecode", "FlateDecode", "LZWDecode", "RunLengthDecode"];

/**
 * The JPEG data of an image stream, or null when the image is not a JPEG. Some producers wrap the
 * JPEG in a second, lossless filter (for example ASCII85); that wrapper is undone here.
 */
function jpegData(stream: PDFRawStream, ctx: PDFContext): Uint8Array | null {
  const f = stream.dict.lookup(PDFName.of("Filter"));
  if (f instanceof PDFName) return f.decodeText() === "DCTDecode" ? stream.contents : null;
  if (!(f instanceof PDFArray) || f.size() === 0) return null;
  const names = f.asArray().map((n) => (n instanceof PDFName ? n.decodeText() : ""));
  if (names[names.length - 1] !== "DCTDecode") return null;
  if (names.length === 1) return stream.contents;
  if (stream.dict.has(PDFName.of("DecodeParms")) || !names.slice(0, -1).every((n) => WRAPPERS.includes(n))) return null;
  try {
    const outer = ctx.obj({ Filter: names.slice(0, -1).map((n) => PDFName.of(n)) });
    return decodePDFRawStream(PDFRawStream.of(outer, stream.contents)).decode();
  } catch {
    return null;
  }
}

function colourComponents(dict: PDFDict): number | undefined {
  const cs = dict.lookup(PDFName.of("ColorSpace"));
  if (cs instanceof PDFName) {
    const n = cs.decodeText();
    return n === "DeviceRGB" ? 3 : n === "DeviceGray" ? 1 : undefined;
  }
  if (cs instanceof PDFArray && cs.size() >= 2) {
    const kind = cs.lookup(0);
    if (kind instanceof PDFName && kind.decodeText() === "ICCBased") {
      const profile = cs.lookup(1);
      const n = (profile as any)?.dict?.lookup?.(PDFName.of("N"));
      return n instanceof PDFNumber ? n.asNumber() : undefined;
    }
  }
  return undefined;
}

export async function recompressImages(
  input: Uint8Array,
  preset: ImagePreset,
  progress?: (done: number, total: number) => void,
): Promise<ImagePassResult> {
  if (!canRecompressImages()) return { bytes: input, found: 0, recompressed: 0, supported: false };
  const doc = await PDFDocument.load(input, { updateMetadata: false });
  const ctx = doc.context;
  const objects = ctx.enumerateIndirectObjects();

  // Images used as masks must keep their exact format.
  const masks = new Set<string>();
  for (const [, obj] of objects) {
    const dict = obj instanceof PDFRawStream ? obj.dict : obj instanceof PDFDict ? obj : null;
    if (!dict) continue;
    for (const key of ["SMask", "Mask"]) {
      const v = dict.get(PDFName.of(key));
      if (v instanceof PDFRef) masks.add(v.toString());
    }
  }

  const targets: [PDFRef, PDFRawStream, Uint8Array][] = [];
  for (const [ref, obj] of objects) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    if (name(d, "Subtype") !== "Image") continue;
    if (masks.has(ref.toString()) || d.has(PDFName.of("Decode")) || d.has(PDFName.of("ImageMask"))) continue;
    const comps = colourComponents(d);
    if (comps !== 3 && comps !== 1) continue; // CMYK and exotic colour spaces are left alone
    const jpeg = jpegData(obj, ctx);
    if (jpeg) targets.push([ref, obj, jpeg]);
  }

  let recompressed = 0;
  for (let i = 0; i < targets.length; i++) {
    const [ref, stream, original] = targets[i];
    try {
      const bitmap = await createImageBitmap(new Blob([original as BlobPart], { type: "image/jpeg" }));
      const scale = Math.min(1, preset.maxSide / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = new OffscreenCanvas(w, h);
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, w, h);
      g.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: preset.quality });
      if (blob.size < Math.min(original.length, stream.contents.length) * 0.9) {
        const d = stream.dict.clone(ctx);
        d.set(PDFName.of("Width"), PDFNumber.of(w));
        d.set(PDFName.of("Height"), PDFNumber.of(h));
        d.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
        d.set(PDFName.of("BitsPerComponent"), PDFNumber.of(8));
        d.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
        d.delete(PDFName.of("DecodeParms"));
        ctx.assign(ref, PDFRawStream.of(d, new Uint8Array(await blob.arrayBuffer())));
        recompressed++;
      }
    } catch {
      // An image the browser cannot decode stays exactly as it was.
    }
    progress?.(i + 1, targets.length);
  }
  if (!recompressed) return { bytes: input, found: targets.length, recompressed: 0, supported: true };
  return { bytes: await doc.save({ useObjectStreams: true }), found: targets.length, recompressed, supported: true };
}
