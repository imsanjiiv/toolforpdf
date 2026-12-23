import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowDown, ArrowUp, FileText, Image as ImageIcon, Loader2, Lock, RotateCcw, X } from "lucide-react";
import FileDropzone from "@/components/FileDropzone";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { RunContext, useJob } from "@/hooks/use-job";
import { AcceptSpec, rejectReason } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { formatBytes } from "@/lib/pdf/files";
import { cn } from "@/lib/utils";
import ResultPanel, { ToolOutput } from "./ResultPanel";

export interface ToolInput {
  id: string;
  file: File;
  status: "checking" | "ready" | "error";
  /** Page count, for PDFs that could be read. */
  pages?: number;
  problem?: string;
  locked?: boolean;
}

interface Props {
  accept: AcceptSpec;
  multiple?: boolean;
  minFiles?: number;
  dropLabel: string;
  dropHint?: string;
  /** Unlock PDF: password-protected files are the point. */
  allowLocked?: boolean;
  /** Repair PDF: files that cannot be read are the point. */
  lenient?: boolean;
  /** Render the options without the surrounding card (for tools that bring their own layout). */
  bare?: boolean;
  /** Plain statement of what the tool can and cannot do. */
  notice?: ReactNode;
  actionLabel: string;
  canRun?: boolean;
  run: (inputs: ToolInput[], ctx: RunContext) => Promise<ToolOutput>;
  children?: (inputs: ToolInput[]) => ReactNode;
}

const Thumb = ({ file }: { file: File }) => {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img src={url} alt="" className="h-10 w-10 rounded-lg object-cover" />;
};

const ToolShell = ({
  accept, multiple = false, minFiles = 1, dropLabel, dropHint, allowLocked, lenient, bare, notice, actionLabel, canRun = true, run, children,
}: Props) => {
  const [inputs, setInputs] = useState<ToolInput[]>([]);
  const job = useJob<ToolOutput>();
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const isPdf = accept.kinds.includes("pdf");
  const isImage = accept.kinds.includes("jpg");

  const patch = (id: string, change: Partial<ToolInput>) =>
    alive.current && setInputs((prev) => prev.map((x) => (x.id === id ? { ...x, ...change } : x)));

  const inspect = useCallback(async (input: ToolInput) => {
    try {
      const { info } = await runPdfJob("inspect", { file: new Uint8Array(await input.file.arrayBuffer()) });
      if (info?.encrypted && !allowLocked) {
        patch(input.id, { status: "error", locked: true, problem: "Password protected — remove the password first." });
      } else {
        patch(input.id, { status: "ready", pages: info?.pages, locked: !!info?.encrypted });
      }
    } catch {
      if (lenient) patch(input.id, { status: "ready" });
      else patch(input.id, { status: "error", problem: "This file cannot be read as a PDF. It may be damaged." });
    }
  }, [allowLocked, lenient]);

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    const picked = multiple ? files : files.slice(0, 1);
    const good: ToolInput[] = [];
    const bad: string[] = [];
    for (const file of picked) {
      const reason = await rejectReason(file, accept);
      if (reason) bad.push(`${file.name} ${reason}`);
      else good.push({ id: crypto.randomUUID(), file, status: isPdf ? "checking" : "ready" });
    }
    if (bad.length) {
      toast({ title: bad.length === 1 ? "File not added" : `${bad.length} files not added`, description: bad.slice(0, 3).join(". ") + ".", variant: "destructive" });
    }
    if (!good.length) return;
    job.reset();
    setInputs((prev) => (multiple ? [...prev, ...good] : good));
    if (isPdf) good.forEach((g) => void inspect(g));
  };

  const remove = (id: string) => setInputs((prev) => prev.filter((x) => x.id !== id));
  const move = (i: number, dir: -1 | 1) =>
    setInputs((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const copy = [...prev];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const startOver = () => { job.reset(); setInputs([]); };

  const checking = inputs.some((x) => x.status === "checking");
  const broken = inputs.some((x) => x.status === "error");
  const ready = inputs.length >= minFiles && !checking && !broken && canRun;
  const s = job.state;

  if (!inputs.length) {
    return (
      <div className="space-y-5">
        <FileDropzone onFiles={addFiles} accept={accept.picker} multiple={multiple} label={dropLabel} hint={dropHint} formats={accept.label} />
        {notice && <Notice>{notice}</Notice>}
      </div>
    );
  }

  if (s.status === "success") {
    return <ResultPanel output={s.result} onReset={startOver} onBack={job.reset} />;
  }

  return (
    <div className="space-y-5">
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card shadow-card" aria-label="Selected files">
        {inputs.map((x, i) => (
          <li key={x.id} className="flex items-center gap-3 px-4 py-3">
            {isImage ? <Thumb file={x.file} /> : (
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                {x.locked ? <Lock className="h-5 w-5" /> : isPdf ? <FileText className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{x.file.name}</p>
              <p className={cn("text-xs", x.status === "error" ? "text-destructive" : "text-muted-foreground")}>
                {formatBytes(x.file.size)}
                {x.status === "checking" && " · checking…"}
                {x.pages !== undefined && ` · ${x.pages} ${x.pages === 1 ? "page" : "pages"}`}
                {x.status === "ready" && x.locked && " · password protected"}
                {x.problem && ` · ${x.problem}`}
              </p>
              {x.status === "error" && x.locked && (
                <Link to="/tools/unlock-pdf" className="text-xs font-semibold text-foreground underline underline-offset-2">Open Unlock PDF</Link>
              )}
              {x.status === "error" && !x.locked && isPdf && (
                <Link to="/tools/repair-pdf" className="text-xs font-semibold text-foreground underline underline-offset-2">Open Repair PDF</Link>
              )}
            </div>
            {multiple && s.status !== "running" && (
              <>
                <Button variant="ghost" size="icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${x.file.name} up`}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => move(i, 1)} disabled={i === inputs.length - 1} aria-label={`Move ${x.file.name} down`}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
              </>
            )}
            {s.status !== "running" && (
              <Button variant="ghost" size="icon" onClick={() => remove(x.id)} aria-label={`Remove ${x.file.name}`}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </li>
        ))}
      </ul>

      {s.status !== "running" && (
        <FileDropzone onFiles={addFiles} accept={accept.picker} multiple={multiple} compact label={multiple ? "Add more files" : "Replace file"} />
      )}

      {s.status === "running" ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card" role="status" aria-live="polite">
          <div className="mb-3 flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium text-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {s.label ?? "Working"}…
            </span>
            {s.value !== null && <span className="tabular-nums text-muted-foreground">{Math.round(s.value * 100)}%</span>}
          </div>
          <Progress value={s.value === null ? 100 : Math.round(s.value * 100)} className={cn("h-2", s.value === null && "animate-pulse")} />
          <div className="mt-4 flex justify-end">
            <Button variant="outline" size="sm" onClick={job.cancel}>Cancel</Button>
          </div>
        </div>
      ) : (
        <>
          {children && !checking && !broken && (
            <div className={bare ? "space-y-5" : "space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card"}>{children(inputs)}</div>
          )}

          {s.status === "error" && (
            <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/5 p-4" role="alert">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-foreground">That didn't work</p>
                <p className="mt-0.5 text-muted-foreground">{s.error.message}</p>
                {s.error.code === "encrypted" && !allowLocked && (
                  <Link to="/tools/unlock-pdf" className="mt-1 inline-block font-semibold text-foreground underline underline-offset-2">Open Unlock PDF</Link>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={job.retry}><RotateCcw className="h-4 w-4" /> Retry</Button>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            <Button variant="ghost" onClick={startOver}>Start over</Button>
            <Button variant="hero" size="lg" className="sm:min-w-48" disabled={!ready} onClick={() => job.run((ctx) => run(inputs, ctx))}>
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {actionLabel}
            </Button>
          </div>
          {multiple && inputs.length < minFiles && (
            <p className="text-right text-xs text-muted-foreground">Add at least {minFiles} files to continue.</p>
          )}
        </>
      )}

      {notice && <Notice>{notice}</Notice>}
    </div>
  );
};

export const Notice = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border border-border bg-secondary px-4 py-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
);

export default ToolShell;
