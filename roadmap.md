# Roadmap — audit of 23 Dec 2026

- [x] Shared PDF layer (`src/lib/pdf`) with a real PDF engine (qpdf) in a Web Worker
- [x] Real password protection / unlocking, lossless + lossy compression, repair
- [x] Shared tool screen: validation, file list, progress, cancel, retry, downloads
- [x] Move every tool onto the shared layer and fix per-tool defects
- [x] Conversion tools: honest limits, no empty output, scanned-PDF detection, OCR
- [x] Homepage: hero, search, filters, FAQ, dark mode, footer; remove unverified claims
- [x] Lazy-loaded tools, Vercel config, developer documentation
- [x] Browser run of every tool with sample files; written test report

## Open
- Run the tools in Firefox and Safari (only Chromium was exercised).
- Edit PDF: render pages on demand and exercise each drawing tool with a file.
- OCR languages beyond English; selectable text for non-Latin conversions (needs an embedded Unicode font).

## SEO improvements
- [x] Check published metadata, crawling rules and sitemap coverage.
- [x] Add app structured data, correct favicon and rendered page-specific metadata.
- [x] Verify metadata on all 29 public pages, category canonical URLs and missing-page indexing hints.
