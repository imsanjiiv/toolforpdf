# ToolForPDF conversion service: LibreOffice + pdf2docx + Tesseract behind a small FastAPI app.
FROM python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer libreoffice-calc libreoffice-impress \
      tesseract-ocr tesseract-ocr-eng \
      fonts-liberation2 fonts-dejavu fonts-crosextra-carlito fonts-crosextra-caladea \
      fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py worker.py ./

# Unprivileged user; the only writable place is /tmp, which is memory-backed in docker-compose.yml.
RUN useradd --create-home --uid 10001 converter
USER converter
ENV PYTHONUNBUFFERED=1 TMPDIR=/tmp
EXPOSE 8000
# --no-access-log: request lines are not recorded.
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
