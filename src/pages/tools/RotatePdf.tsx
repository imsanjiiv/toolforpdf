import { useEffect, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import ToolShell, { ToolInput } from "@/components/tool/ToolShell";
import { PageGrid, PageThumb } from "@/components/tool/PageGrid";
import { Button } from "@/components/ui/button";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

type Turns = Record<number, number>;

const Options = ({ input, turns, setTurns }: { input: ToolInput; turns: Turns; setTurns: (t: Turns) => void }) => {
  const count = input.pages ?? 0;
  useEffect(() => setTurns({}), [input.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = (delta: number) => {
    const next: Turns = {};
    for (let p = 1; p <= count; p++) next[p] = ((turns[p] ?? 0) + delta + 360) % 360;
    setTurns(next);
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="soft" size="sm" onClick={() => all(270)}><RotateCcw className="h-4 w-4" /> All left</Button>
        <Button variant="soft" size="sm" onClick={() => all(90)}><RotateCw className="h-4 w-4" /> All right</Button>
        <Button variant="ghost" size="sm" onClick={() => setTurns({})}>Reset</Button>
        <span className="ml-auto text-sm text-muted-foreground">Click a page to turn it 90° to the right.</span>
      </div>
      <PageGrid
        file={input.file}
        count={count}
        tile={(page, _i, doc) => {
          const t = turns[page] ?? 0;
          return (
            <button
              key={page}
              type="button"
              aria-label={`Rotate page ${page}`}
              onClick={() => setTurns({ ...turns, [page]: (t + 90) % 360 })}
              className="overflow-hidden rounded-xl border border-border bg-card text-left transition-smooth hover:-translate-y-0.5 hover:border-primary"
            >
              <PageThumb doc={doc} page={page} rotate={t} />
              <div className="flex items-center justify-between px-2 py-1 text-xs">
                <span className="font-semibold text-foreground">Page {page}</span>
                <span className="text-muted-foreground">{t ? `+${t}°` : ""}</span>
              </div>
            </button>
          );
        }}
      />
    </>
  );
};

const RotatePdf = () => {
  const [turns, setTurns] = useState<Turns>({});
  const changed = Object.values(turns).filter(Boolean).length;
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to rotate"
      dropHint="Turn single pages or the whole document."
      actionLabel="Apply rotation"
      canRun={changed > 0}
      run={async ([input], ctx) => {
        const list = Array.from({ length: input.pages ?? 0 }, (_, i) => turns[i + 1] ?? 0);
        const res = await runPdfJob("rotate", { file: await bytesOf(input.file), turns: list }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-rotated.pdf`)], title: `${plural(changed, "page")} rotated` };
      }}
    >
      {([input]) => <Options input={input} turns={turns} setTurns={setTurns} />}
    </ToolShell>
  );
};

export default RotatePdf;
