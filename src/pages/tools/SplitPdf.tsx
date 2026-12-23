import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { PageGrid, PageThumb } from "@/components/tool/PageGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { parseRangeGroups, toRangeString } from "@/lib/pdf/pages";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

type Mode = "ranges" | "each";

const SplitPdf = () => {
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState("");

  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to split"
      dropHint="Split by page ranges, or save every page as its own file."
      actionLabel="Split PDF"
      canRun={mode === "each" || ranges.trim().length > 0}
      run={async ([input], ctx) => {
        const total = input.pages ?? 0;
        const groups = mode === "each" ? Array.from({ length: total }, (_, i) => [i + 1]) : parseRangeGroups(ranges, total);
        const res = await runPdfJob("pick", { file: await bytesOf(input.file), groups }, jobOpts(ctx));
        const name = stem(input.file);
        const pad = String(total).length;
        const files = res.files.map((b, i) =>
          pdfOut(b, groups[i].length === 1 ? `${name}-page-${String(groups[i][0]).padStart(pad, "0")}.pdf` : `${name}-pages-${toRangeString(groups[i])}.pdf`),
        );
        // The same range typed twice would give two files with one name.
        const seen = new Map<string, number>();
        files.forEach((f) => {
          const n = (seen.get(f.name) ?? 0) + 1;
          seen.set(f.name, n);
          if (n > 1) f.name = f.name.replace(/\.pdf$/, `-${n}.pdf`);
        });
        return { files, title: `Split into ${plural(files.length, "file")}`, zipName: `${name}-split.zip` };
      }}
    >
      {([input]) => (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant={mode === "ranges" ? "hero" : "soft"} size="sm" onClick={() => setMode("ranges")}>By page ranges</Button>
            <Button variant={mode === "each" ? "hero" : "soft"} size="sm" onClick={() => setMode("each")}>Every page separately</Button>
          </div>
          {mode === "ranges" ? (
            <div>
              <Label htmlFor="ranges">Page ranges</Label>
              <Input id="ranges" value={ranges} onChange={(e) => setRanges(e.target.value)} placeholder="e.g. 1-3, 4, 5-9" className="mt-1.5" />
              <p className="mt-1 text-xs text-muted-foreground">Each range becomes its own PDF. This document has {plural(input.pages ?? 0, "page")}.</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">You will get {plural(input.pages ?? 0, "file")}, one per page.</p>
          )}
          <PageGrid
            file={input.file}
            count={input.pages ?? 0}
            tile={(page, _i, doc) => (
              <div key={page} className="overflow-hidden rounded-xl border border-border bg-card">
                <PageThumb doc={doc} page={page} />
                <div className="px-2 py-1 text-xs font-semibold text-foreground">Page {page}</div>
              </div>
            )}
          />
        </>
      )}
    </ToolShell>
  );
};

export default SplitPdf;
