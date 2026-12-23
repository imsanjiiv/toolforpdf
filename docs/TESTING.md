# Test report — 23 December 2026

Every tool was run in a real browser (headless Chromium) against the development build: a sample file was uploaded, the tool was run, the download was saved, and the downloaded file was opened with independent software (pypdf, qpdf, Poppler, python-docx, openpyxl, python-pptx, Pillow) to check its contents. Five tools were run again against the production build.

Sample files: a 5-page PDF with mixed page sizes and one rotated page; a 300-page PDF; a photo PDF (4.7 MB JPEG); a PDF with a losslessly stored photo; a scanned (image-only) PDF; AES-256 and owner-password-only encrypted PDFs; a truncated PDF; random bytes with a PDF header; a PNG renamed `.pdf`; a text file renamed `.pdf`; an empty file; a JPEG with EXIF rotation; a JPEG named `.png`; DOCX (English and Hindi/Japanese); XLSX with 80 rows and a 30-column sheet; CSV; PPTX.

Automated tests: 40 passing (`bun run test`). Type check: clean. Lint: 0 errors. Production build: succeeds.

## Tool by tool

| Tool | Result | What was checked in the output |
| --- | --- | --- |
| Merge PDF | Pass | 8 pages in order; each page's size and rotation identical to the source. 300 + 300 pages merged to 600. |
| Split PDF | Pass | Ranges `1-2, 4, 5` gave 3 files with exactly those pages. `2-9` on a 5-page file is refused with an explanation. |
| Rotate PDF | Pass | Rotation added to existing rotation (90° page turned twice → 270°); sizes unchanged. |
| Organize PDF | Pass | New order, removed page gone, rotated page rotated. |
| Extract Pages | Pass | Pages 2, 4, 5 extracted unchanged. |
| Remove Pages | Pass | Pages 1 and 3 removed; the rest unchanged. Removing every page is refused. |
| N-up Pages | Pass | 5 pages → 2 A4 sheets; the rotated page is shown the right way round. |
| Compress PDF — lossless | Pass | 13 KB → 2.6 KB; text identical. 300 pages: 202 KB → 106 KB; text identical. |
| Compress PDF — balanced / strong | Pass | Photo PDF 4.71 MB → 949 KB / 253 KB; text still selectable and identical; photo resized, not the page. |
| Compress PDF — nothing to gain | Pass | Already-optimised file: no download offered, no saving claimed. |
| Repair PDF | Pass | Truncated file: 5 of 5 pages recovered, text intact. Unrecoverable file: clear failure, no output. |
| JPG to PDF | Pass | 3 images → 3 pages in the chosen order; EXIF-rotated photo upright; JPEG misnamed `.png` accepted by content. |
| Word to PDF | Pass | 3 pages; heading, accents, table with borders, all 60 paragraphs present; text selectable. Hindi/Japanese document converted as page images, complete. |
| Excel to PDF | Pass | All 80 rows; long cell wrapped, not cut; 30-column sheet continued on a second part. CSV converted. |
| PowerPoint to PDF | Pass | 3 pages at the slide's size; titles and bullets in order; text-less slide labelled. |
| HTML to PDF | Pass | Multi-page output; `<script>` and `onerror` did not run; page CSS did not leak into the app; unsafe file name cleaned. |
| PDF to JPG | Pass | 5 valid JPEGs at 150 dpi, none blank. 300 pages → 300 files in one ZIP. |
| PDF to PNG | Pass | 5 valid PNGs, none blank. |
| PDF to Word | Pass | Opens in python-docx; text of all 5 pages; wrapped lines joined into paragraphs. |
| PDF to Word — scanned, OCR off | Pass | No file produced; told the PDF is a scan and how to turn on OCR. |
| PDF to Word — scanned, OCR on | Pass | All three printed lines recognised correctly. |
| PDF to Excel | Pass | Table → 4 rows × 3 columns; numbers stored as numbers. Scanned PDF: no empty workbook, clear message. |
| PDF to PowerPoint | Pass | 5 slides shaped like the pages, one picture each. |
| Edit PDF | Pass (save path) | Opens, saves a valid 5-page PDF. Encrypted PDF refused with a message. Individual drawing tools were not exercised one by one in this run. |
| Watermark | Pass | On every page, centred and upright, including the rotated page; page sizes unchanged. |
| Page Numbers | Pass | "n / total" at the visible bottom centre, including on the rotated page. |
| Crop PDF | Pass | 20 pt trimmed from each visible edge on every page, including the rotated page. |
| Sign PDF | Pass | Drawn signature placed upright at the visible bottom right of the rotated page 4. |
| Protect PDF | Pass | Output is a `.pdf` encrypted with AES-256 (PDF 2.0, R6). pypdf, qpdf and Poppler all refuse to open it without the password and open it with it. Page text and the password do not appear in the file. Password not found in browser storage. Hostile file name did not execute and was cleaned. |
| Unlock PDF | Pass | Wrong password refused; correct password gives an unencrypted 5-page PDF. Works on files from Protect PDF and from other software. Unprotected file: told there is nothing to unlock. |

Also checked: cancelling a running job returns to the options with no result; a locked PDF added to another tool is flagged and the action disabled; PNG-as-PDF, text-as-PDF, empty and garbage files are each rejected with a reason; home page search, filters, FAQ and dark mode; no horizontal overflow at 390 px.

## Known limitations

- **Everything runs on the visitor's device.** There is no fixed size limit, but very large files can exhaust memory, especially on phones. The largest file tested was 4.9 MB / 600 pages; files of hundreds of megabytes were not tested.
- **Only Chromium was tested.** Firefox and Safari were not run. Lossy compression needs `OffscreenCanvas` (Safari 16.4+); where missing, only lossless optimisation is applied and the result says so.
- **Compression** reduces JPEG photos and converts losslessly stored photos to JPEG. CMYK images, masks and exotic colour spaces are left as they are. PDFs that are mostly text gain only what lossless repacking gives.
- **Unlock PDF** needs the document's own password (user or owner). It does not remove restrictions from an owner-protected file without that password. The `.html` bundles made by the previous version of Protect PDF are not opened by Unlock; those files still unlock themselves when opened in a browser.
- **Word to PDF** re-lays the document out for A4: page breaks and fonts differ from Word; headers, footers, footnotes, columns and text boxes are not converted. `.doc` is not supported.
- **Excel to PDF** writes plain tables: no colours, fonts, merged cells, charts or images.
- **PowerPoint to PDF** converts slide text only. Pictures, backgrounds, charts and positioning are not reproduced. `.ppt` is not supported.
- **Non-Latin scripts** in Word, Excel, PowerPoint and HTML conversions are saved as page images (text not selectable), because the built-in PDF fonts cover Latin scripts only. Watermark, page-number and Edit PDF text is limited to Latin characters and says so when given anything else.
- **PDF to Word** converts text, reading order and font sizes; not images, tables or columns. **PDF to Excel** infers columns from gaps and may need tidying. **PDF to PowerPoint** slides are pictures.
- **OCR** is English only, available in PDF to Word, and downloads a ~4 MB language model from the jsDelivr CDN on first use (the document is not sent). Accuracy depends on scan quality; skewed or low-resolution scans were not tested.
- **Edit PDF** renders every page up front, so long documents open slowly; it has not been moved onto the background worker.
- **Merge** drops bookmarks of the source files. **N-up** drops links and form fields.
- **Crop** hides content outside the new edges; it does not delete it from the file.
- **Sign PDF** places a drawing; it is not a cryptographic digital signature.
- Conversions built on browser layout (Word, HTML, non-Latin Excel/PowerPoint) run on the main thread; the page stays usable but is busier than during worker jobs.
