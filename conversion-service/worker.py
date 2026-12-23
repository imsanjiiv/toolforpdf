"""Conversion steps that run in a separate, killable process. Prints one JSON line with the outcome."""
from __future__ import annotations

import json
import logging
import subprocess
import sys
from pathlib import Path

import pymupdf

MIN_CHARS = 8  # fewer characters than this on a page means it is a picture of text


def fail(code: str, message: str):
    print(json.dumps({"code": code, "message": message}))
    sys.exit(2)


def ocr_page(page: "pymupdf.Page", work: Path, index: int) -> list[str]:
    """Recognised paragraphs of one page (Tesseract separates paragraphs with blank lines)."""
    image = work / f"ocr-{index}.png"
    page.get_pixmap(dpi=300, alpha=False).save(image)
    result = subprocess.run(["tesseract", str(image), "stdout", "--psm", "3", "-l", "eng"], capture_output=True, timeout=110)
    image.unlink(missing_ok=True)
    paragraphs, current = [], []
    for line in result.stdout.decode("utf-8", "replace").splitlines() + [""]:
        line = line.strip()
        if line:
            current.append(line)
        elif current:
            paragraphs.append(" ".join(current))
            current = []
    return paragraphs


def pdf_to_docx(src: Path, dst: Path, ocr: bool):
    from docx import Document
    from docx.enum.section import WD_ORIENT
    from docx.shared import Pt
    from pdf2docx import Converter

    logging.disable(logging.CRITICAL)
    try:
        doc = pymupdf.open(src)
    except Exception:
        fail("damaged", "This file could not be read as a PDF. It may be damaged.")
    if doc.needs_pass:
        fail("encrypted", "This PDF is password protected. Remove the password with Unlock PDF first.")
    pages = doc.page_count
    if pages == 0:
        fail("invalid-input", "This PDF has no pages.")
    scanned = [i for i in range(pages) if len(doc[i].get_text().strip()) < MIN_CHARS]
    if len(scanned) == pages and not ocr:
        fail("no-text", "This PDF has no selectable text, it looks like a scan. Turn on text recognition and try again.")

    recognised: dict[int, list[str]] = {}
    if ocr:
        for i in scanned:
            paragraphs = ocr_page(doc[i], dst.parent, i)
            if paragraphs:
                recognised[i] = paragraphs
    sizes = [(doc[i].rect.width, doc[i].rect.height) for i in range(pages)]
    doc.close()

    if len(scanned) == pages:
        # Nothing but scans: the document is the recognised text, one section per page at the page's own size.
        if not recognised:
            fail("no-text", "No text could be recognised in this PDF.")
        out = Document()
        for i in range(pages):
            section = out.sections[0] if i == 0 else out.add_section()
            w, h = sizes[i]
            section.orientation = WD_ORIENT.LANDSCAPE if w > h else WD_ORIENT.PORTRAIT
            section.page_width, section.page_height = Pt(w), Pt(h)
            for text in recognised.get(i, []):
                out.add_paragraph(text)
        out.save(dst)
    else:
        converter = Converter(str(src))
        try:
            converter.convert(str(dst))
        finally:
            converter.close()
        if recognised:
            out = Document(dst)
            for i, paragraphs in sorted(recognised.items()):
                out.add_page_break()
                out.add_heading(f"Recognised text of scanned page {i + 1}", level=2)
                for text in paragraphs:
                    out.add_paragraph(text)
            out.save(dst)
    print(json.dumps({"pages": pages, "scannedPages": len(scanned), "ocrPages": len(recognised)}))


if __name__ == "__main__":
    command = sys.argv[1]
    if command == "count-pages":
        print(pymupdf.open(sys.argv[2]).page_count)
    elif command == "pdf-to-docx":
        try:
            pdf_to_docx(Path(sys.argv[2]), Path(sys.argv[3]), "--ocr" in sys.argv)
        except SystemExit:
            raise
        except Exception:
            fail("failed", "This PDF could not be converted. Its structure may be too unusual to rebuild as a document.")
