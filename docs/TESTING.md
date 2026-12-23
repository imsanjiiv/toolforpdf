# Test report — 23 December 2026 (conversion engine brief)

Every tool was run in a real browser (headless Chromium) against the development build: a real sample file was uploaded, the tool was run, the download was saved, and the downloaded file was reopened with independent software (pypdf, qpdf, Poppler, python-docx, openpyxl, python-pptx, Pillow, LibreOffice) to check format, page count, content and layout. 78 checks, all passing at the end of the run.

Sample files: a professionally formatted Word document (logo, header and footer, coloured bold/italic/underlined text, alignment, bullets, numbering, hyperlink, shaded table, page break, landscape section); a Hindi/Japanese Word document; a damaged `.docx`; a formatted workbook (coloured header, 80 rows, merged cell, 30-column sheet); CSV; a presentation with a coloured shape and a picture; a 5-page PDF with portrait, landscape and rotated pages; a 300-page PDF; a PDF with coloured text, a table, a picture and a link; a photo PDF (5.2 MB); a scanned PDF; AES-256 encrypted PDFs; a PDF cut off mid-page; random bytes with a PDF header; a PNG renamed `.pdf`; an empty file; JPG and PNG images.

Automated tests: 57 passing (`bun run test`). Type check: clean. Lint: 0 errors. Production build: succeeds.

The conversion server was run in the test environment without Docker (LibreOffice 26.8, pdf2docx 0.5.13, Tesseract) and used through the website. **The live site has no conversion server connected yet**, so visitors currently get the "on this device" results below.

## Tool by tool

| Tool | Previous issue | Fix implemented | Test result | Remaining limitations |
| --- | --- | --- | --- | --- |
| Merge PDF | None found | None needed | Pass: 8 pages in order, sizes and rotation kept; 300 + 300 pages gave 600 | Bookmarks of the source files are dropped |
| Split PDF | None found | None needed | Pass: ranges `1-2, 4, 5` gave 3 files with those pages; `2-9` on 5 pages refused with a reason | |
| Rotate PDF | None found | None needed | Pass: 90° added to every page, including the already rotated one; sizes unchanged | |
| Organize PDF | None found | None needed | Pass: reorder, remove and rotate all applied | |
| Extract Pages | None found | None needed | Pass: pages 2, 4, 5 unchanged | |
| Remove Pages | None found | None needed | Pass: pages 1 and 3 removed; removing every page refused | |
| N-up Pages | None found | None needed | Pass: 5 pages on 2 sheets, text kept | Links and form fields are dropped |
| Compress PDF | Only three levels (Lossless, Balanced, Strong) | Four levels: Low, Medium, High, Lossless | Pass: 5.2 MB photo PDF became 1.59 MB / 687 KB / 237 KB; text and link kept at every level; sizes and percentage shown; a file that cannot shrink produces no download | Only photos are reduced; CMYK images and masks are left alone; text-only PDFs gain little |
| Repair PDF | A file that ended in the middle of a page was reported as unrecoverable | The unfinished last object is closed and its length corrected before the structure is rebuilt | Pass: all 5 pages of the cut-off file recovered; unrecoverable file fails clearly with no output | The content of the page where the cut happened can be incomplete |
| JPG to PDF | None found | None needed | Pass: 3 images, 3 pages, sizes and orientation kept | |
| Word to PDF | Converted through simplified HTML: lost colours, fonts, headers, footers, page setup; always A4 | New on-device engine lays the document out with docx-preview and writes each page as it looks, with a selectable text layer and working links; bullets, section page sizes and repeated headers/footers handled. Optional LibreOffice conversion on the server | Pass on device: page size and landscape section kept, logo, colours, table shading, header and footer present, all text selectable, link works; Hindi/Japanese rendered correctly; damaged file refused with retry. Pass on server: 4 pages, identical page setup, text and link | On device: fonts not installed are substituted, so line and page breaks can differ from Word; pages are pictures with a text layer (larger files); shapes, charts and text boxes may be simplified; a header linked from an earlier section may not repeat; non-Latin text is not selectable; `.doc` not supported. Not tested with documents over about 10 pages |
| Excel to PDF | Plain tables only | LibreOffice conversion on the server keeps colours, fonts, borders, merged cells | Pass on server: all rows, wide sheet, formatting. Pass on device: all 80 rows and the long cell present; CSV converted | On device (the only path until a server is connected): values in plain tables, no colours, fonts, merged cells or charts |
| PowerPoint to PDF | Text only | LibreOffice conversion on the server keeps pictures, shapes, backgrounds and positions | Pass on server: 3 slides at slide size, shape text and picture present. Pass on device: 3 pages, slide text | On device (the only path until a server is connected): slide text only. `.ppt` on the server only |
| HTML to PDF | None found | None needed | Pass: multi-page, text present, `<script>` and `onerror` did not run | |
| PDF to JPG | None found | None needed | Pass: 5 valid images with correct orientation; 300 pages gave 300 files | |
| PDF to PNG | None found | None needed | Pass: 5 valid images with correct orientation | |
| PDF to Word | Plain text only: no colours, bold/italic, tables, alignment or page setup; one mode | Two modes. Editable Document: paragraphs rebuilt with size, bold, italic, typeface family, colour, alignment, indents, real tables, and one section per page with its size and orientation. Preserve Visual Layout: each page as a full-page picture, stated as not editable. OCR kept. Optional pdf2docx conversion on the server adds pictures and columns | Pass on device: red bold 22 pt heading, blue italic serif text, joined paragraph, centred line, 4 × 3 editable table, portrait + landscape sections; visual mode gives 2 picture pages that open as exactly 2 pages in LibreOffice; scanned PDF refused without OCR and recognised with it; 300 pages converted. Pass on server: table, picture, text; OCR | Editable mode on device leaves out pictures and drawings, does not rebuild columns, headers or footers, and infers tables from alignment (borderless tables and merged cells can be missed). The result is a reconstruction and will differ from the PDF. OCR is English only |
| PDF to Excel | A heading on the page could add an empty column to a table | Columns are taken from the rows that have several cells | Pass: `Item / Qty / Price` in three columns, numbers stored as numbers; scanned PDF refused | Columns are inferred from gaps; merged and multi-line cells may need tidying |
| PDF to PowerPoint | None found | None needed | Pass: 5 slides, one picture each | Slides are pictures, not editable text |
| Edit PDF | None found | None needed | Pass (save path): opens and saves a valid 5-page PDF | The individual drawing tools were not exercised one by one in this run; long documents open slowly |
| Watermark | None found | None needed | Pass: on all 5 pages, page sizes kept | Latin characters only |
| Page Numbers | None found | None needed | Pass: "n / 5" on every page, sizes kept | |
| Crop PDF | None found | None needed | Pass: 20 pt trimmed from each edge | Content outside the crop is hidden, not deleted |
| Sign PDF | None found | None needed | Pass: drawn signature placed, pages unchanged | A drawing, not a cryptographic signature |
| Protect PDF | None found (real AES-256 since the first audit) | None needed | Pass: `.pdf` output, AES-256 (R6), refused by qpdf without the password, opens with it in Poppler and pypdf; page text and password not readable in the file | A forgotten password cannot be recovered |
| Unlock PDF | None found | None needed | Pass: wrong password refused; unlocks our file and one encrypted by qpdf | Needs the document's own password |

Also checked: with no server connected, none of the four converters shows an upload option; with a server, the action stays disabled until the consent box is ticked; a locked PDF added to another tool is flagged and the action disabled; a PNG renamed `.pdf` and an empty file are rejected with a reason; a corrupted PDF is flagged with a link to Repair; cancelling a running job returns to the options; no sideways scrolling at 390 px on the changed pages; the server refuses requests from a site that is not on its list, returns clear errors for damaged and encrypted files, and left no temporary folders behind.

## Not tested

- Firefox and Safari. In Safari the on-device Word engine may fall back to a second page renderer (html2canvas) whose text positions are less exact.
- The Docker image of the conversion server (no Docker in the test environment); the same code was run directly.
- Files of hundreds of megabytes. The largest were 5.2 MB and 600 pages.
- Word documents written by Microsoft Word itself with complex content (columns, text boxes, SmartArt, footnotes); samples were generated with python-docx.
- Skewed or low-resolution scans for OCR.
