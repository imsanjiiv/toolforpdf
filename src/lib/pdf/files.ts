export type FileKind = "pdf" | "jpg" | "png" | "zip" | "ole" | "text" | "unknown";

/** Identifies a file by its leading bytes rather than by its name or reported type. */
export function sniffKind(head: Uint8Array): FileKind {
  const at = (i: number) => head[i] ?? -1;
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "jpg";
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return "png";
  if (at(0) === 0x50 && at(1) === 0x4b && (at(2) === 0x03 || at(2) === 0x05) ) return "zip";
  if (at(0) === 0xd0 && at(1) === 0xcf && at(2) === 0x11 && at(3) === 0xe0) return "ole";
  // The PDF header may be preceded by a few junk bytes; readers accept it within the first 1024.
  const n = Math.min(head.length, 1024);
  for (let i = 0; i + 4 < n; i++) {
    if (head[i] === 0x25 && head[i + 1] === 0x50 && head[i + 2] === 0x44 && head[i + 3] === 0x46 && head[i + 4] === 0x2d) return "pdf";
  }
  for (let i = 0; i < n; i++) if (head[i] === 0) return "unknown";
  return head.length ? "text" : "unknown";
}

export async function sniffFile(file: Blob): Promise<FileKind> {
  return sniffKind(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 2 : 1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

/** File name without its extension, stripped of characters that are unsafe in file names or markup. */
export function baseName(name: string): string {
  const stem = name.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  // eslint-disable-next-line no-control-regex
  const clean = stem.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().slice(0, 120);
  return clean || "document";
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/** Percentage saved, never negative. One decimal below 10% so a small saving is not shown as "0%". */
export const savedPercent = (before: number, after: number) => {
  if (!(before > 0) || after >= before) return 0;
  const pct = (1 - after / before) * 100;
  return pct < 10 ? Math.max(0.1, Math.round(pct * 10) / 10) : Math.round(pct);
};

/** Saves a blob as a file. The object URL is released a little later, once the browser has started the download. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
