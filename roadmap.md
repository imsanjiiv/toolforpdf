# Roadmap — audit of 23 Dec 2026

- [x] Shared PDF layer (`src/lib/pdf`) with a real PDF engine (qpdf) in a Web Worker
- [x] Real password protection / unlocking, lossless + lossy compression, repair
- [x] Shared tool screen: validation, file list, progress, cancel, retry, downloads
- [x] Move every tool onto the shared layer and fix per-tool defects
- [x] Conversion tools: honest limits, no empty output, scanned-PDF detection, OCR
- [x] Homepage: hero, search, filters, FAQ, dark mode, footer; remove unverified claims
- [x] Lazy-loaded tools, Vercel config, developer documentation
- [x] Browser run of every tool with sample files; written test report

## Conversion engine brief of 23 Dec 2026
- [x] Word to PDF: document rendering engine on the device (design kept, selectable text, links) plus LibreOffice on the conversion server
- [x] PDF to Word: Editable Document and Preserve Visual Layout modes, OCR, layout-aware server engine (pdf2docx)
- [x] Excel and PowerPoint to PDF: LibreOffice on the conversion server; on-device path kept
- [x] Compression: Low, Medium, High, Lossless
- [x] Repair keeps pages of files cut mid-page; PDF to Excel no longer adds an empty column
- [x] Conversion server package (`conversion-service/`), consent before upload, privacy page
- [x] All 26 tools re-run in a browser with real files; report in docs/TESTING.md

## Open
- Host the conversion server (owner) and give its https address, then set `VITE_CONVERSION_API_URL`; the Docker image has not been built yet.
- On-device Excel and PowerPoint to PDF still write values/text only (formatting needs the server).
- Run the tools in Firefox and Safari (only Chromium was exercised).
- Edit PDF: render pages on demand and exercise each drawing tool with a file.
- OCR languages beyond English; selectable text for non-Latin conversions (needs an embedded Unicode font).

## SEO improvements
- [x] Check published metadata, crawling rules and sitemap coverage.
- [x] Add app structured data, correct favicon and rendered page-specific metadata.
- [x] Verify metadata on all 29 public pages, category canonical URLs and missing-page indexing hints.
