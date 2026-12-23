import { ReactNode, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { canvasBlob, openPdf, PDFDocumentProxy, releaseCanvas, renderPage } from "@/lib/pdf/render";
import { cn } from "@/lib/utils";

/** Opens a PDF for previewing and closes it (freeing pdf.js memory) when the file changes or the view goes away. */
function usePdfDocument(file: File | undefined) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setDoc(null);
    setFailed(false);
    if (!file) return;
    let cancelled = false;
    let opened: PDFDocumentProxy | null = null;
    openPdf(file)
      .then((d) => {
        opened = d;
        if (cancelled) void d.destroy();
        else setDoc(d);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      void opened?.destroy();
    };
  }, [file]);
  return { doc, failed };
}

/** A page preview that is only rendered once it scrolls into view, so long documents stay light. */
export const PageThumb = ({ doc, page, rotate = 0 }: { doc: PDFDocumentProxy; page: number; rotate?: number }) => {
  const holder = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisible(true);
        io.disconnect();
      }
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let made: string | null = null;
    (async () => {
      try {
        const p = await doc.getPage(page);
        const base = p.getViewport({ scale: 1 });
        const canvas = await renderPage(p, 220 / Math.max(base.width, base.height));
        const blob = await canvasBlob(canvas, "image/jpeg", 0.75);
        releaseCanvas(canvas);
        p.cleanup();
        if (cancelled) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      } catch {
        /* preview only */
      }
    })();
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [visible, doc, page]);

  return (
    <div ref={holder} className="grid aspect-[3/4] place-items-center overflow-hidden bg-secondary">
      {url ? (
        <img src={url} alt={`Page ${page}`} className="max-h-full max-w-full object-contain transition-transform duration-300" style={{ transform: `rotate(${rotate}deg)` }} />
      ) : (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      )}
    </div>
  );
};

interface GridProps {
  file: File;
  /** Page numbers (1-based) in display order. Defaults to the document order. */
  order?: number[];
  count: number;
  tile: (page: number, index: number, doc: PDFDocumentProxy) => ReactNode;
}

/** Grid of page previews. The caller decides what each tile looks like and does. */
export const PageGrid = ({ file, order, count, tile }: GridProps) => {
  const { doc, failed } = usePdfDocument(file);
  const pages = order ?? Array.from({ length: count }, (_, i) => i + 1);
  if (failed) return <p className="text-sm text-muted-foreground">Page previews are not available for this file.</p>;
  if (!doc) {
    return (
      <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading pages…
      </div>
    );
  }
  return (
    <div className={cn("grid max-h-[32rem] grid-cols-3 gap-3 overflow-y-auto p-0.5 sm:grid-cols-4 md:grid-cols-5")}>
      {pages.map((page, i) => tile(page, i, doc))}
    </div>
  );
};
