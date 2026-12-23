import { FileKind, sniffFile } from "./files";

/** What a tool accepts: checked by file signature first, then by extension where the signature is shared. */
export interface AcceptSpec {
  label: string;
  kinds: FileKind[];
  exts: string[];
  /** Passed to the file picker so it filters the dialog. */
  picker: Record<string, string[]>;
}

export const ACCEPT = {
  pdf: { label: "PDF", kinds: ["pdf"], exts: [".pdf"], picker: { "application/pdf": [".pdf"] } },
  images: { label: "JPG or PNG", kinds: ["jpg", "png"], exts: [".jpg", ".jpeg", ".png"], picker: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] } },
  docx: { label: "Word (.docx)", kinds: ["zip"], exts: [".docx"], picker: { "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"] } },
  pptx: { label: "PowerPoint (.pptx)", kinds: ["zip"], exts: [".pptx"], picker: { "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"] } },
  sheet: {
    label: "Excel or CSV",
    kinds: ["zip", "ole", "text"],
    exts: [".xlsx", ".xls", ".csv"],
    picker: {
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
      "text/csv": [".csv"],
    },
  },
} satisfies Record<string, AcceptSpec>;

/** Returns a reason when the file is not what the tool accepts, otherwise null. */
export async function rejectReason(file: File, spec: AcceptSpec): Promise<string | null> {
  if (file.size === 0) return "is empty";
  const kind = await sniffFile(file);
  if (!spec.kinds.includes(kind)) return `is not a ${spec.label} file`;
  const lower = file.name.toLowerCase();
  // Signatures settle PDF and images. Office formats share the ZIP signature, so the extension decides.
  const bySignature = kind === "pdf" || kind === "jpg" || kind === "png";
  if (!bySignature && !spec.exts.some((e) => lower.endsWith(e))) return `is not a ${spec.label} file`;
  return null;
}
