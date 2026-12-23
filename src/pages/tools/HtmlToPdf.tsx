import { useState } from "react";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import ResultPanel, { ToolOutput } from "@/components/tool/ResultPanel";
import { Notice } from "@/components/tool/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useJob } from "@/hooks/use-job";
import { htmlToPdf } from "@/lib/convert/htmlPdf";
import { baseName } from "@/lib/pdf/files";
import { plural } from "@/lib/pdf/tool-helpers";

type Mode = "auto" | "text" | "image";

const HtmlToPdf = () => {
  const [html, setHtml] = useState("<h1>Hello</h1>\n<p>Edit this HTML and export it to PDF.</p>");
  const [name, setName] = useState("document");
  const [mode, setMode] = useState<Mode>("auto");
  const job = useJob<ToolOutput>();
  const s = job.state;

  const start = () =>
    job.run(async (ctx) => {
      const res = await htmlToPdf(html, ctx, { mode });
      return {
        files: [{ name: `${baseName(name)}.pdf`, blob: res.blob }],
        title: `PDF ready — ${plural(res.pages, "page")}`,
        detail: res.mode === "text" ? "Text in the PDF is selectable and searchable." : "Pages were saved as images, so the text is not selectable.",
      };
    });

  if (s.status === "success") return <ResultPanel output={s.result} onReset={job.reset} onBack={job.reset} />;
  const busy = s.status === "running";

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="html-name">File name</Label>
          <Input id="html-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5" disabled={busy} />
        </div>
        <div>
          <Label htmlFor="html-mode">Output</Label>
          <Select value={mode} onValueChange={(v) => setMode(v as Mode)} disabled={busy}>
            <SelectTrigger id="html-mode" className="mt-1.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Automatic</SelectItem>
              <SelectItem value="text">Selectable text (Latin scripts)</SelectItem>
              <SelectItem value="image">Exact appearance (pages as images)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="html-source">HTML</Label>
        <Textarea id="html-source" value={html} onChange={(e) => setHtml(e.target.value)} className="mt-1.5 min-h-[280px] font-mono text-sm" disabled={busy} spellCheck={false} />
      </div>
      {s.status === "error" && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/5 p-4" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <p className="flex-1 text-sm text-muted-foreground"><span className="font-semibold text-foreground">That didn't work. </span>{s.error.message}</p>
          <Button variant="outline" size="sm" onClick={job.retry}><RotateCcw className="h-4 w-4" /> Retry</Button>
        </div>
      )}
      <div className="flex items-center justify-end gap-3">
        {busy && <Button variant="outline" onClick={job.cancel}>Cancel</Button>}
        <Button variant="hero" size="lg" onClick={start} disabled={busy || !html.trim()}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? (s.label ?? "Working") + "…" : "Convert to PDF"}
        </Button>
      </div>
      <Notice>
        The HTML is laid out on A4 pages. Scripts, forms and embedded frames are removed and never run. Images that live on other websites are included only if that site allows it. “Automatic” writes selectable text for plain Latin-script HTML, and saves page images when the HTML has its own CSS or uses other scripts. “Selectable text” ignores your CSS.
      </Notice>
    </div>
  );
};

export default HtmlToPdf;
