import type { RunContext } from "@/hooks/use-job";
import { pdfBlob } from "./client";
import { baseName } from "./files";

export const bytesOf = async (file: File) => new Uint8Array(await file.arrayBuffer());
export const pdfOut = (bytes: Uint8Array, name: string) => ({ name, blob: pdfBlob(bytes) });
export const jobOpts = (ctx: RunContext) => ({ signal: ctx.signal, onProgress: (v: number, label?: string) => ctx.progress(v, label) });
export const stem = (file: File) => baseName(file.name);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
