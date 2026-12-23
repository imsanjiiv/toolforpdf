"""ToolForPDF conversion service.

High-fidelity document conversion that a browser cannot do on its own:
  POST /convert/office-to-pdf   Word, Excel, PowerPoint (and OpenDocument) -> PDF, with LibreOffice
  POST /convert/pdf-to-docx     PDF -> editable Word document, with pdf2docx (+ Tesseract OCR)
  GET  /health                  which engines are installed and the limits in force

Every job runs in its own temporary folder and its own LibreOffice profile with macros disabled.
The folder is deleted as soon as the response has been sent, whether the job succeeded or not.
Nothing is written anywhere else and file names are never logged.
"""
from __future__ import annotations

import asyncio
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "50"))
CONVERT_TIMEOUT_S = int(os.environ.get("CONVERT_TIMEOUT_S", "120"))
MAX_CONCURRENT_JOBS = int(os.environ.get("MAX_CONCURRENT_JOBS", "2"))
MAX_QUEUE_WAIT_S = int(os.environ.get("MAX_QUEUE_WAIT_S", "30"))
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
SOFFICE = os.environ.get("SOFFICE_BIN") or shutil.which("soffice") or shutil.which("libreoffice")
TESSERACT = shutil.which("tesseract")
WORKER = str(Path(__file__).with_name("worker.py"))

ZIP, OLE, PDF = b"PK\x03\x04", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", b"%PDF-"
# extension -> accepted file signatures (None = plain text formats)
OFFICE_TYPES: dict[str, tuple[bytes, ...] | None] = {
    ".docx": (ZIP,), ".xlsx": (ZIP,), ".pptx": (ZIP,), ".odt": (ZIP,), ".ods": (ZIP,), ".odp": (ZIP,),
    ".doc": (OLE,), ".xls": (OLE,), ".ppt": (OLE,), ".rtf": (b"{\\rtf",), ".csv": None,
}

app = FastAPI(title="ToolForPDF conversion service", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    expose_headers=["X-Pages", "X-Engine", "X-Ocr-Pages", "X-Scanned-Pages"],
)
jobs = asyncio.Semaphore(MAX_CONCURRENT_JOBS)


class Problem(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


@app.exception_handler(Problem)
async def problem_handler(_: Request, exc: Problem):
    return JSONResponse({"code": exc.code, "message": exc.message}, status_code=exc.status)


@app.middleware("http")
async def origin_guard(request: Request, call_next):
    # Browsers always send Origin on cross-site POSTs; anything else that is not on the list is refused.
    origin = request.headers.get("origin")
    if request.method == "POST" and (not origin or origin not in ALLOWED_ORIGINS):
        return JSONResponse({"code": "forbidden", "message": "This site is not allowed to use the conversion service."}, status_code=403)
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > (MAX_UPLOAD_MB + 1) * 1024 * 1024:
        return JSONResponse({"code": "too-large", "message": f"The file is larger than the {MAX_UPLOAD_MB} MB limit."}, status_code=413)
    return await call_next(request)


@app.get("/health")
async def health():
    return {
        "ok": True,
        "engines": {"libreoffice": bool(SOFFICE), "pdf2docx": True, "ocr": bool(TESSERACT)},
        "limits": {"maxUploadMb": MAX_UPLOAD_MB, "timeoutSeconds": CONVERT_TIMEOUT_S},
        "retention": "Files are deleted as soon as the conversion response has been sent.",
    }


async def save_upload(upload: UploadFile, target: Path) -> bytes:
    """Streams the upload to disk, enforcing the size limit, and returns its first bytes."""
    limit = MAX_UPLOAD_MB * 1024 * 1024
    size, head = 0, b""
    with target.open("wb") as out:
        while chunk := await upload.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                raise Problem(413, "too-large", f"The file is larger than the {MAX_UPLOAD_MB} MB limit.")
            if len(head) < 16:
                head += chunk[: 16 - len(head)]
            out.write(chunk)
    if size == 0:
        raise Problem(400, "invalid-input", "The file is empty.")
    return head


async def run(cmd: list[str], cwd: Path, env: dict[str, str] | None = None) -> tuple[int, str]:
    """Runs a converter in its own process group so a timeout kills it and everything it started."""
    proc = await asyncio.create_subprocess_exec(
        *cmd, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, start_new_session=True,
    )
    try:
        out, _ = await asyncio.wait_for(proc.communicate(), CONVERT_TIMEOUT_S)
    except asyncio.TimeoutError:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        await proc.wait()
        raise Problem(504, "timeout", f"The conversion took longer than {CONVERT_TIMEOUT_S} seconds and was stopped.")
    return proc.returncode or 0, out.decode("utf-8", "replace")


class Job:
    """A private working folder that always disappears, plus a place in the queue."""

    async def __aenter__(self) -> Path:
        try:
            await asyncio.wait_for(jobs.acquire(), MAX_QUEUE_WAIT_S)
        except asyncio.TimeoutError:
            raise Problem(503, "busy", "The conversion service is busy. Please try again in a minute.")
        self.dir = Path(tempfile.mkdtemp(prefix="job-"))
        return self.dir

    async def __aexit__(self, *_):
        shutil.rmtree(self.dir, ignore_errors=True)
        jobs.release()


PROFILE = """<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="BlockUntrustedRefererLinks" oor:op="fuse"><value>true</value></prop></item>
</oor:items>
"""


@app.post("/convert/office-to-pdf")
async def office_to_pdf(file: UploadFile = File(...)):
    if not SOFFICE:
        raise Problem(501, "unavailable", "LibreOffice is not installed on the conversion service.")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in OFFICE_TYPES:
        raise Problem(400, "invalid-input", "This file type is not supported. Send a Word, Excel or PowerPoint file.")
    async with Job() as work:
        src = work / f"input{ext}"
        head = await save_upload(file, src)
        signatures = OFFICE_TYPES[ext]
        if signatures and not any(head.startswith(s) for s in signatures):
            raise Problem(400, "invalid-input", "The file's contents do not match its type. It may be damaged or renamed.")
        profile = work / "profile" / "user"
        profile.mkdir(parents=True)
        (profile / "registrymodifications.xcu").write_text(PROFILE, encoding="utf-8")
        out_dir = work / "out"
        out_dir.mkdir()
        await run(
            [SOFFICE, "--headless", "--norestore", "--nolockcheck", "--nodefault", "--nofirststartwizard", "--nologo",
             f"-env:UserInstallation=file://{work / 'profile'}", "--convert-to", "pdf", "--outdir", str(out_dir), str(src)],
            cwd=work, env={**os.environ, "HOME": str(work)},
        )
        result = out_dir / "input.pdf"
        if not result.exists() or result.stat().st_size < 100:
            raise Problem(422, "failed", "This document could not be converted. It may be damaged or password protected.")
        data = result.read_bytes()
        if not data.startswith(PDF):
            raise Problem(500, "failed", "The converter did not produce a valid PDF.")
        code, out = await run([sys.executable, WORKER, "count-pages", str(result)], cwd=work)
        pages = out.strip() if code == 0 else ""
    return Response(data, media_type="application/pdf", headers={"X-Pages": pages, "X-Engine": "libreoffice", "Cache-Control": "no-store"})


@app.post("/convert/pdf-to-docx")
async def pdf_to_docx(file: UploadFile = File(...), ocr: str = Form("false")):
    async with Job() as work:
        src, dst = work / "input.pdf", work / "output.docx"
        head = await save_upload(file, src)
        if not head.startswith(PDF):
            raise Problem(400, "invalid-input", "This file is not a PDF.")
        cmd = [sys.executable, WORKER, "pdf-to-docx", str(src), str(dst)]
        if ocr.lower() in ("1", "true", "yes", "on"):
            if not TESSERACT:
                raise Problem(501, "unavailable", "Text recognition is not installed on the conversion service.")
            cmd.append("--ocr")
        code, out = await run(cmd, cwd=work)
        try:
            info = json.loads(out.strip().splitlines()[-1])
        except (ValueError, IndexError):
            info = {}
        if code != 0 or not dst.exists():
            raise Problem(422, info.get("code", "failed"), info.get("message", "This PDF could not be converted."))
        data = dst.read_bytes()
        if not data.startswith(ZIP):
            raise Problem(500, "failed", "The converter did not produce a valid Word document.")
    return Response(
        data,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"X-Pages": str(info.get("pages", "")), "X-Ocr-Pages": str(info.get("ocrPages", 0)),
                 "X-Scanned-Pages": str(info.get("scannedPages", 0)), "X-Engine": "pdf2docx", "Cache-Control": "no-store"},
    )


@app.exception_handler(HTTPException)
async def http_handler(_: Request, exc: HTTPException):
    return JSONResponse({"code": "failed", "message": str(exc.detail)}, status_code=exc.status_code)
