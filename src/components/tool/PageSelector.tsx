import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parsePageList, toRangeString } from "@/lib/pdf/pages";
import { cn } from "@/lib/utils";
import { PageGrid, PageThumb } from "./PageGrid";

interface Props {
  file: File;
  count: number;
  selected: number[];
  onChange: (pages: number[]) => void;
  label: string;
  /** Tints selected pages as "will be removed" instead of "will be kept". */
  destructive?: boolean;
}

/** Pick pages by clicking previews or by typing ranges; the two stay in sync. */
const PageSelector = ({ file, count, selected, onChange, label, destructive }: Props) => {
  const [text, setText] = useState(toRangeString(selected));
  const [error, setError] = useState<string | null>(null);
  const set = new Set(selected);

  useEffect(() => {
    setText(toRangeString(selected));
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.join(",")]);

  const typed = (value: string) => {
    setText(value);
    if (!value.trim()) { setError(null); onChange([]); return; }
    try {
      const pages = parsePageList(value, count);
      setError(null);
      if (pages.join() !== selected.join()) onChange(pages);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggle = (page: number) => {
    const next = new Set(set);
    if (next.has(page)) next.delete(page); else next.add(page);
    onChange([...next].sort((a, b) => a - b));
  };

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="page-ranges">{label}</Label>
        <Input id="page-ranges" value={text} onChange={(e) => typed(e.target.value)} placeholder="e.g. 1-3, 5, 8-10" className="mt-1.5" aria-invalid={!!error} />
        <p className={cn("mt-1 text-xs", error ? "text-destructive" : "text-muted-foreground")}>
          {error ?? `Type ranges or click pages below. This document has ${count} ${count === 1 ? "page" : "pages"}.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="soft" size="sm" onClick={() => onChange(Array.from({ length: count }, (_, i) => i + 1))}>Select all</Button>
        <Button variant="soft" size="sm" onClick={() => onChange([])}>Clear</Button>
        <span className="ml-auto self-center text-sm text-muted-foreground">{selected.length} selected</span>
      </div>
      <PageGrid
        file={file}
        count={count}
        tile={(page, _i, doc) => {
          const on = set.has(page);
          return (
            <button
              key={page}
              type="button"
              aria-pressed={on}
              aria-label={`Page ${page}`}
              onClick={() => toggle(page)}
              className={cn(
                "relative overflow-hidden rounded-xl border-2 bg-card text-left transition-smooth hover:-translate-y-0.5",
                on ? (destructive ? "border-destructive ring-2 ring-destructive/25" : "border-primary ring-2 ring-primary/30") : "border-border",
              )}
            >
              <div className={cn(on && destructive && "opacity-40")}><PageThumb doc={doc} page={page} /></div>
              <div className="px-2 py-1 text-xs font-semibold text-foreground">Page {page}</div>
              {on && (
                <span className={cn("absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full", destructive ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground")}>
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        }}
      />
    </div>
  );
};

export default PageSelector;
