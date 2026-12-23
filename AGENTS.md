# Architecture rules

- PDF processing lives in `src/lib/pdf` as React-free functions (`ops.ts`, `layout.ts`) and runs through `runPdfJob` in a Web Worker; tool components never call pdf-lib or qpdf directly. Why: one tested implementation, a responsive page, and cancellation that frees memory.
- Structural PDF work (merge, page selection, rotation, encryption, decryption, repair, lossless optimisation) uses qpdf (WebAssembly); pdf-lib is only for drawing on pages. Why: pdf-lib cannot encrypt and mis-handles encrypted or damaged files.
- Every file tool is built on `components/tool/ToolShell` (validation, file list, progress, cancel, retry, result). Why: uniform behaviour and no per-tool copies of upload/download code.
- Tools are lazy-loaded from `pages/ToolPage.tsx`, and heavy libraries are imported with `import()` inside the job that needs them. Why: first load stays small.
- Runtime files that must not be bundled (pdf.js fonts/decoders, the OCR worker and engine) are served by the `vendorAssets` plugin in `vite.config.ts`, not with `?url` imports. Why: the dev server transforms `?url` scripts and `importScripts` then fails.
- Positions drawn onto a page go through `geometry()` in `layout.ts`. Why: content must land correctly on rotated and cropped pages.
- A new rule about what a tool allows or computes gets a test in `src/test`. Why: outputs are only reported as working when validated.
- Conversions a browser cannot do faithfully (LibreOffice, pdf2docx) live in the separately deployed `conversion-service/` and are reached only through `src/lib/convert/server.ts`, gated by `mayUpload()` (server configured + chosen + consent); every such tool keeps a working on-device path. Why: no upload without consent, and the site must work with no server.
- Code that needs the DOM for layout (docx-preview, `visualPdf.ts`) stays in `src/lib/convert` on the main thread; pure text-layout helpers go in `src/lib/pdf/textLayout.ts` without pdf.js imports. Why: workers have no DOM, and tests cannot load pdf.js.
