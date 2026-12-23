import createModule from "@neslinesli93/qpdf-wasm";
import { PdfError } from "./errors";

export interface QpdfResult {
  code: number;
  lines: string[];
}

export interface Qpdf {
  write(path: string, bytes: Uint8Array): void;
  read(path: string): Uint8Array;
  exists(path: string): boolean;
  remove(path: string): void;
  /** Runs qpdf with the given arguments. Arguments are never logged. */
  exec(args: string[], onLine?: (line: string) => void): QpdfResult;
}

export interface QpdfSource {
  wasmBinary?: ArrayBuffer | Uint8Array;
  locateFile?: () => string;
}

/**
 * Starts a qpdf instance (the real qpdf engine compiled to WebAssembly).
 * qpdf writes its messages to the console, so they are captured here instead.
 */
export async function createQpdf(source: QpdfSource): Promise<Qpdf> {
  let sink: ((line: string) => void) | null = null;
  const capture = (...a: unknown[]) => sink?.(a.map(String).join(" "));
  const original = { log: console.log, error: console.error, warn: console.warn };
  console.log = capture;
  console.error = capture;
  console.warn = capture;
  let mod: any;
  try {
    mod = await (createModule as any)({ ...source, noInitialRun: true });
  } finally {
    console.log = original.log;
    console.error = original.error;
    console.warn = original.warn;
  }
  const FS = mod.FS;
  return {
    write: (path, bytes) => FS.writeFile(path, bytes),
    read: (path) => FS.readFile(path) as Uint8Array,
    exists: (path) => {
      try {
        FS.stat(path);
        return true;
      } catch {
        return false;
      }
    },
    remove: (path) => {
      try {
        FS.unlink(path);
      } catch {
        /* not there */
      }
    },
    exec: (args, onLine) => {
      const lines: string[] = [];
      sink = (line) => {
        lines.push(line);
        onLine?.(line);
      };
      let code: number;
      try {
        code = mod.callMain(args);
      } catch (e: any) {
        code = typeof e?.status === "number" ? e.status : 2;
      } finally {
        sink = null;
      }
      return { code, lines };
    },
  };
}

/** Runs qpdf and turns a failure into a PdfError the interface can show. Exit code 3 means "done, with warnings". */
export function qrun(q: Qpdf, args: string[], onLine?: (line: string) => void): QpdfResult {
  const res = q.exec(args, onLine);
  if (res.code === 0 || res.code === 3) return res;
  const text = res.lines.join("\n");
  if (/invalid password/i.test(text)) {
    throw new PdfError("invalid-password", "That password is not correct for this PDF.");
  }
  throw new PdfError("damaged", "This file could not be read as a PDF. It may be damaged — try Repair PDF.");
}

/** True when the file carries any PDF encryption, with or without an opening password. */
export function isEncrypted(q: Qpdf, path: string): boolean {
  const r = q.exec(["--is-encrypted", path]);
  return r.code === 0 || /invalid password/i.test(r.lines.join("\n"));
}

/** True when the file cannot be opened without supplying a password. */
export function requiresPassword(q: Qpdf, path: string): boolean {
  const r = q.exec(["--requires-password", path]);
  return r.code === 0 || (r.code === 2 && /invalid password/i.test(r.lines.join("\n")));
}
