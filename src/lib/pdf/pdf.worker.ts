/// <reference lib="webworker" />
// Runs one PDF job off the main thread so the page stays responsive. A fresh worker is started
// per job and terminated afterwards, which also frees every byte the job used.
import wasmUrl from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";
import { toPdfError } from "./errors";
import { OpContext, OpName, ops } from "./ops";
import { createQpdf, Qpdf } from "./qpdf";

let engine: Promise<Qpdf> | null = null;

self.onmessage = async (e: MessageEvent<{ op: OpName; payload: any }>) => {
  const ctx: OpContext = {
    qpdf: () => (engine ??= createQpdf({ locateFile: () => wasmUrl })),
    progress: (value, label) => self.postMessage({ t: "progress", value: Math.max(0, Math.min(1, value)), label }),
  };
  try {
    const result = await (ops[e.data.op] as any)(e.data.payload, ctx);
    (self as any).postMessage({ t: "ok", result }, result.files.map((f: Uint8Array) => f.buffer));
  } catch (err) {
    const pe = toPdfError(err);
    self.postMessage({ t: "error", code: pe.code, message: pe.message });
  }
};
