export type PdfErrorCode =
  | "encrypted"
  | "invalid-password"
  | "not-encrypted"
  | "damaged"
  | "invalid-input"
  | "no-text"
  | "unsupported"
  | "cancelled"
  | "failed";

/** An error with a stable code and a message that is safe to show to the user. */
export class PdfError extends Error {
  code: PdfErrorCode;
  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = "PdfError";
    this.code = code;
  }
}

export const isCancelled = (e: unknown) =>
  (e instanceof PdfError && e.code === "cancelled") || (e as any)?.name === "AbortError";

export const toPdfError = (e: unknown): PdfError => {
  if (e instanceof PdfError) return e;
  if ((e as any)?.name === "AbortError") return new PdfError("cancelled", "Cancelled.");
  const msg = String((e as any)?.message ?? "");
  if (/encrypt/i.test(msg)) {
    return new PdfError("encrypted", "This PDF is password protected. Remove the password with Unlock PDF first.");
  }
  return new PdfError("failed", "Something went wrong while processing this file.");
};
