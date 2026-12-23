# ToolForPDF conversion service

A small server that does the conversions a web browser cannot do well on its own:

| Endpoint | What it does | Engine |
| --- | --- | --- |
| `POST /convert/office-to-pdf` | Word, Excel, PowerPoint (`.docx .doc .xlsx .xls .pptx .ppt .odt .ods .odp .rtf .csv`) to PDF | LibreOffice (headless) |
| `POST /convert/pdf-to-docx` | PDF to an editable Word document with text, tables and pictures. Form field `ocr=true` recognises text on scanned pages (English) | pdf2docx, Tesseract |
| `GET /health` | Installed engines and limits | |

Both `POST` endpoints take one multipart field named `file` and answer with the converted file, or with
`{"code": "...", "message": "..."}` and an error status. The website shows `message` to the visitor.

The service is optional. Without it the website converts on the visitor's device and never uploads anything.

## Run it

Requires Docker.

```bash
cd conversion-service
# edit ALLOWED_ORIGINS in docker-compose.yml to your site's address(es)
docker compose up -d --build
curl http://localhost:8000/health
```

Put it behind HTTPS (a reverse proxy such as Caddy, Nginx or your host's load balancer). The website
refuses to use a server address that is not `https://`, except `http://localhost` for local testing.

Any host that runs a Docker container works: a VPS, Fly.io, Render, Railway, Google Cloud Run, AWS App Runner.
Give it at least 1 vCPU and 2 GB of memory. It keeps no data, so it needs no disk or database.

### Without Docker (development)

```bash
# needs LibreOffice (soffice) and tesseract on PATH
pip install -r requirements.txt
ALLOWED_ORIGINS=http://localhost:8080 uvicorn app:app --port 8000 --no-access-log
```

## Connect the website

Set one build-time variable for the website and rebuild it:

```
VITE_CONVERSION_API_URL=https://convert.your-domain.example
```

- Local development: put the line in `.env.local`.
- Lovable: ask in chat to "set the conversion server address to https://…"; it is a public address, not a secret.
- Vercel / Netlify: add it under Environment Variables.

When the variable is set, Word to PDF, Excel to PDF, PowerPoint to PDF and PDF to Word show a
"Where to convert" choice. The server is used only for a document whose owner picked
"Conversion server, best quality" and ticked the consent box. When it is not set, the choice is not shown.

There is no API key in the browser, because anything shipped to a browser is public. Access is limited by
`ALLOWED_ORIGINS` (requests from other websites are refused) and by the limits below. If you front the
service with your own gateway that adds authentication, keep that credential on the gateway.

## Settings (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | none | Comma-separated website addresses allowed to convert. Nothing is accepted until this is set |
| `MAX_UPLOAD_MB` | 50 | Largest accepted file |
| `CONVERT_TIMEOUT_S` | 120 | A conversion running longer is killed |
| `MAX_CONCURRENT_JOBS` | 2 | Conversions running at the same time; others wait up to `MAX_QUEUE_WAIT_S` (30) and are then told the service is busy |

## What it does with documents

- Each job gets its own temporary folder and its own LibreOffice profile. The folder is deleted as soon as the
  response is sent, on success, failure and timeout alike. Nothing else is written.
- Macros are disabled (`MacroSecurityLevel` 3, `DisableMacrosExecution`), and links to untrusted locations are blocked.
- Uploads are checked by file signature, not just by name, and are stored under a fixed name; the visitor's
  file name is never used on disk and never logged. Access logging is off.
- Converters run as separate processes in their own process group; a timeout kills the whole group.
- The container runs as an unprivileged user with a read-only file system, memory-backed `/tmp`, no Linux
  capabilities, a memory limit and a process limit (see `docker-compose.yml`).

## Limits to know

- Fonts: the image includes Liberation, DejaVu, Carlito (for Calibri), Caladea (for Cambria) and Noto. A document
  using another font is rendered with a substitute, which can move line and page breaks. Add fonts to the image to match more closely.
- LibreOffice is very close to Microsoft Office but not identical; complex SmartArt, some charts and WordArt can differ.
- PDF to Word rebuilds structure that a PDF does not store, so the result will not match every layout exactly.
  Scanned pages are converted to plain recognised paragraphs.
- Password-protected Office files and PDFs are refused.
- OCR is English only; add `tesseract-ocr-<lang>` packages and change `-l eng` in `worker.py` for other languages.

## Verified

Run on 23 December 2026 outside Docker with LibreOffice 26.8 and Tesseract, through the website in a real browser:
a formatted Word document (4 pages, header and footer, table, picture, link, landscape section), a formatted
workbook, a presentation with shapes and pictures, a PDF with a table and a picture, a scanned PDF with OCR,
a damaged `.docx`, an encrypted PDF, a request without an allowed origin. The Docker image itself was not built
in this environment (no Docker available), so build it once and run `curl /health` before relying on it.
