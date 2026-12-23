# ToolForPDF

26 PDF tools that run entirely in the browser: organise, compress, repair, convert, edit, protect and unlock.
Live site: https://toolforpdf.lovable.app/

Documents are processed on the visitor's device. There is no backend and nothing is uploaded.

## Tech stack

- React 18, TypeScript, Vite 5, Tailwind CSS 3, shadcn/ui, react-router
- [qpdf](https://qpdf.sourceforge.io/) compiled to WebAssembly — page operations, AES-256 encryption, decryption, lossless optimisation, repair
- pdf-lib — drawing on pages (watermark, numbers, crop, N-up, signature, edits)
- pdf.js — previews, rendering to images, text extraction
- jsPDF, html2canvas, mammoth, SheetJS, docx, PptxGenJS — Office and HTML conversions
- Tesseract.js — optional text recognition (OCR) for scanned pages

## Getting started

Requires [Bun](https://bun.sh) 1.1+ (or Node 20+ with npm).

```bash
bun install
bun run dev        # http://localhost:8080
```

| Command | What it does |
| --- | --- |
| `bun run dev` | Development server with hot reload |
| `bun run build` | Production build into `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun run test` | Automated tests (Vitest) |
| `bun run lint` | ESLint |
| `bunx tsc -b --noEmit` | Type check |

`bun.lock` is the lockfile of record. If you prefer npm, run `npm install` once to regenerate `package-lock.json` from `package.json` before using `npm ci`.

The project opens in VS Code like any Vite project; no editor-specific setup is needed.

## Project layout

```
src/
  lib/pdf/            Shared PDF layer (no React)
    ops.ts            Every PDF job: merge, pick, rotate, organize, protect, unlock, repair, compress, …
    layout.ts         pdf-lib drawing: watermark, page numbers, crop, N-up, images, signature
    compressImages.ts Lossy photo recompression (text is never rasterised)
    qpdf.ts           Wrapper around the qpdf WebAssembly module
    pdf.worker.ts     Web Worker that runs the jobs
    client.ts         runPdfJob(): start a job, get progress, cancel
    render.ts         pdf.js: open, render, extract text
    accept.ts         File validation by signature
    files.ts, pages.ts, errors.ts
  lib/convert/        HTML → PDF pipeline, PDF → Office helpers, OCR
  components/tool/    Shared tool screen: file list, progress, cancel, retry, result and downloads
  hooks/use-job.ts    One job at a time with progress, cancellation and retry
  pages/tools/        One small component per tool (options + what to run)
  lib/tools.ts        Tool catalogue and search
  test/               Vitest suites
```

### Adding or changing a tool

1. Put the processing in `src/lib/pdf/ops.ts` (or `layout.ts`) as a pure function and cover it in `src/test/`.
2. Create `src/pages/tools/YourTool.tsx` using `<ToolShell>`: it supplies upload, validation, page counts, progress, cancel, retry and downloads.
3. Register it in `src/lib/tools.ts` and `src/pages/ToolPage.tsx`, and add the URL to `public/sitemap.xml`.

Tools are lazy-loaded, so a new tool adds nothing to the first page load.

## How processing works

- A job runs in a fresh Web Worker (`pdf.worker.ts`), so the page stays responsive. Cancelling terminates the worker, which also frees its memory.
- Password-protected PDFs are detected on upload. Every tool except Unlock refuses them rather than producing a broken file.
- Passwords exist only in component state and in the worker call. They are not logged, stored or sent anywhere.
- Download links use object URLs that are revoked when the result is dismissed.
- `vite.config.ts` contains a small `vendorAssets` plugin that serves pdf.js fonts/decoders (`/pdfjs`) and the OCR engine (`/ocr`) from `node_modules` and copies them into `dist/` on build.

The one network request made on behalf of a document feature: the first use of OCR downloads the English language model (about 4 MB) from the jsDelivr CDN. The document itself is not sent.

## Deployment

The build output is a static site (`dist/`), so any static host works.

**Vercel** — `vercel.json` is included: it sets the build command, the output directory, long-lived caching for hashed assets and the single-page-app rewrite. Import the repository in Vercel and deploy; no environment variables are needed.

**Other hosts** (Netlify, Cloudflare Pages, GitHub Pages, nginx) — run `bun run build`, publish `dist/`, and route unknown paths to `/index.html`. `.wasm` files must be served with `Content-Type: application/wasm`.

**Lovable** — the project is also developed on Lovable. Two dev-only packages exist for its preview (`lovable-tagger`, `@lovable.dev/vite-plugin-dev-server-bridge`). They are not part of the production bundle and the app builds and runs without Lovable.

## Testing

`bun run test` runs 40 automated tests against the real qpdf engine: page order/size/rotation, encryption and decryption (verified with an independent reader), compression rules, repair of damaged files, drawing on rotated pages, file-signature checks, page-range parsing and HTML sanitising.

The tool-by-tool results of the last full browser run are in [docs/TESTING.md](docs/TESTING.md), together with known limitations.

## Author

Sanjeev Kumar
