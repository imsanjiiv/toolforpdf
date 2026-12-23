import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Trash2, Undo2 } from "lucide-react";
import ToolShell, { ToolInput } from "@/components/tool/ToolShell";
import { PageGrid, PageThumb } from "@/components/tool/PageGrid";
import { Button } from "@/components/ui/button";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";
import { cn } from "@/lib/utils";

interface Item { page: number; turn: number; removed: boolean }

const Options = ({ input, items, setItems }: { input: ToolInput; items: Item[]; setItems: (i: Item[]) => void }) => {
  const count = input.pages ?? 0;
  useEffect(() => setItems(Array.from({ length: count }, (_, i) => ({ page: i + 1, turn: 0, removed: false }))), [input.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const copy = [...items];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setItems(copy);
  };
  const edit = (i: number, change: Partial<Item>) => setItems(items.map((x, k) => (k === i ? { ...x, ...change } : x)));
  if (items.length !== count) return null;
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {items.filter((x) => !x.removed).length} of {count} pages kept. Use the arrows to reorder, the bin to drop a page.
      </p>
      <PageGrid
        file={input.file}
        count={count}
        order={items.map((x) => x.page)}
        tile={(page, i, doc) => {
          const it = items[i];
          return (
            <div key={page} className={cn("overflow-hidden rounded-xl border bg-card", it.removed ? "border-destructive/40" : "border-border")}>
              <div className={cn(it.removed && "opacity-30")}><PageThumb doc={doc} page={page} rotate={it.turn} /></div>
              <div className="flex items-center justify-between px-2 py-1 text-xs">
                <span className="font-semibold text-foreground">{it.removed ? "Removed" : `Page ${page}`}</span>
                <span className="text-muted-foreground">#{i + 1}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border bg-secondary/40 p-1">
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move page ${page} earlier`}><ArrowLeft className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => edit(i, { turn: (it.turn + 90) % 360 })} aria-label={`Rotate page ${page}`}><RotateCw className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => edit(i, { removed: !it.removed })} aria-label={it.removed ? `Restore page ${page}` : `Remove page ${page}`}>
                  {it.removed ? <Undo2 className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5 text-destructive" />}
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move page ${page} later`}><ArrowRight className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          );
        }}
      />
    </>
  );
};

const OrganizePdf = () => {
  const [items, setItems] = useState<Item[]>([]);
  const kept = items.filter((x) => !x.removed);
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to organize"
      dropHint="Reorder, rotate and remove pages."
      actionLabel="Save organized PDF"
      canRun={kept.length > 0}
      run={async ([input], ctx) => {
        const res = await runPdfJob("organize", { file: await bytesOf(input.file), pages: kept.map(({ page, turn }) => ({ page, turn })) }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-organized.pdf`)], title: `${plural(kept.length, "page")} saved in the new order` };
      }}
    >
      {([input]) => <Options input={input} items={items} setItems={setItems} />}
    </ToolShell>
  );
};

export default OrganizePdf;
