import { ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Download, FileArchive, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes, savedPercent } from "@/lib/pdf/files";
import { relatedTools, toolColor } from "@/lib/tools";
import { cn } from "@/lib/utils";

export interface OutputFile { name: string; blob: Blob }
export interface ToolOutput {
  files: OutputFile[];
  /** Shown as the headline, e.g. "3 pages extracted". */
  title: string;
  detail?: ReactNode;
  /** Original and resulting size, shown when present. */
  sizes?: { before: number; after: number };
  /** Name for the "download all" archive when there are several files. */
  zipName?: string;
}

interface Props {
  output: ToolOutput;
  onReset: () => void;
  onBack: () => void;
}

const ResultPanel = ({ output, onReset, onBack }: Props) => {
  const { files } = output;
  // One object URL per file for as long as the panel is shown; all are released when it goes away.
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f.blob)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  useEffect(() => () => { if (zipUrl) URL.revokeObjectURL(zipUrl); }, [zipUrl]);

  const makeZip = async () => {
    setZipping(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      files.forEach((f) => zip.file(f.name, f.blob));
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      setZipUrl(url);
      const a = document.createElement("a");
      a.href = url;
      a.download = output.zipName ?? "files.zip";
      a.click();
    } finally {
      setZipping(false);
    }
  };

  const { slug = "" } = useParams();
  const related = relatedTools(slug);
  const none = files.length === 0;
  const images = files.every((f) => f.blob.type.startsWith("image/"));

  return (
    <div className="space-y-5">
    <div className="animate-fade-in-up rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" data-testid="result-panel">
      <div className="text-center">
        <div className={cn("mx-auto grid h-14 w-14 place-items-center rounded-full", none ? "bg-secondary text-muted-foreground" : "bg-success/10 text-success")}>
          {none ? <Info className="h-7 w-7" /> : <CheckCircle2 className="h-7 w-7" />}
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-foreground">{output.title}</h2>
        {output.detail && <div className="mx-auto mt-1.5 max-w-xl text-sm text-muted-foreground">{output.detail}</div>}
      </div>

      {output.sizes && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-center">
          <div>
            <p className="text-xs text-muted-foreground">Original</p>
            <p className="font-display text-lg font-bold" data-testid="size-before">{formatBytes(output.sizes.before)}</p>
          </div>
          <span className="text-2xl text-muted-foreground" aria-hidden>→</span>
          <div>
            <p className="text-xs text-muted-foreground">Result</p>
            <p className="font-display text-lg font-bold" data-testid="size-after">{formatBytes(output.sizes.after)}</p>
          </div>
          {!none && (
            <span className="rounded-full bg-success/15 px-3 py-1 text-sm font-semibold text-success" data-testid="size-saved">
              {savedPercent(output.sizes.before, output.sizes.after)}% smaller
            </span>
          )}
        </div>
      )}

      {files.length === 1 && (
        <div className="mt-6 flex flex-col items-center gap-4">
          <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3 text-left">
            <span className="min-w-0 truncate text-sm font-semibold text-foreground" data-testid="result-name">{files[0].name}</span>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground" data-testid="result-size">{formatBytes(files[0].blob.size)}</span>
          </div>
          <Button asChild variant="hero" size="lg" className="w-full max-w-md">
            <a href={urls[0]} download={files[0].name}>
              <Download className="h-4 w-4" /> Download File
            </a>
          </Button>
        </div>
      )}

      {files.length > 1 && (
        <>
          <div className="mt-6 flex justify-center">
            <Button variant="hero" size="lg" onClick={makeZip} disabled={zipping}>
              {zipping ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
              Download all ({files.length}) as ZIP
            </Button>
          </div>
          <ul className={images ? "mt-5 grid max-h-[28rem] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4" : "mt-5 max-h-80 divide-y divide-border overflow-y-auto rounded-2xl border border-border"}>
            {files.map((f, i) =>
              images ? (
                <li key={f.name} className="overflow-hidden rounded-xl border border-border bg-background">
                  <a href={urls[i]} download={f.name} className="group block">
                    <div className="aspect-[3/4] bg-secondary">
                      <img src={urls[i]} alt={f.name} loading="lazy" className="h-full w-full object-contain" />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                      <span className="truncate font-medium text-foreground">{f.name}</span>
                      <Download className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
                    </div>
                  </a>
                </li>
              ) : (
                <li key={f.name} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{f.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(f.blob.size)}</span>
                  <Button asChild variant="soft" size="sm">
                    <a href={urls[i]} download={f.name}><Download className="h-4 w-4" /> Download</a>
                  </Button>
                </li>
              ),
            )}
          </ul>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" onClick={onReset}>Process Another File</Button>
        <Button variant="ghost" onClick={onBack}>Change options</Button>
      </div>
    </div>

      {related.length > 0 && (
        <section aria-label="Related tools">
          <h3 className="mb-3 text-sm font-bold text-foreground">Related tools</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {related.map((t) => {
              const Icon = t.icon;
              return (
                <li key={t.slug}>
                  <Link to={`/tools/${t.slug}`} className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-smooth hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", toolColor[t.slug])}><Icon className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{t.name}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-smooth group-hover:text-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};

export default ResultPanel;
