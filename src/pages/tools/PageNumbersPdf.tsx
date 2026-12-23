import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import type { Corner } from "@/lib/pdf/layout";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const PageNumbersPdf = () => {
  const [position, setPosition] = useState<Corner>("bottom-center");
  const [size, setSize] = useState(12);
  const [start, setStart] = useState(1);
  const [showTotal, setShowTotal] = useState(true);
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF"
      dropHint="Number every page, in the corner you choose."
      actionLabel="Add page numbers"
      canRun={size >= 6 && size <= 72 && start >= 0}
      run={async ([input], ctx) => {
        const res = await runPdfJob("pageNumbers", { file: await bytesOf(input.file), position, size, start, showTotal }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-numbered.pdf`)], title: `${plural(input.pages ?? 0, "page")} numbered` };
      }}
    >
      {() => (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="pn-pos">Position</Label>
              <Select value={position} onValueChange={(v) => setPosition(v as Corner)}>
                <SelectTrigger id="pn-pos" className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bottom-center">Bottom center</SelectItem>
                  <SelectItem value="bottom-right">Bottom right</SelectItem>
                  <SelectItem value="bottom-left">Bottom left</SelectItem>
                  <SelectItem value="top-center">Top center</SelectItem>
                  <SelectItem value="top-right">Top right</SelectItem>
                  <SelectItem value="top-left">Top left</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="pn-size">Font size (6 to 72)</Label>
              <Input id="pn-size" type="number" min={6} max={72} value={size} onChange={(e) => setSize(Number(e.target.value))} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="pn-start">First number</Label>
              <Input id="pn-start" type="number" min={0} value={start} onChange={(e) => setStart(Number(e.target.value))} className="mt-1.5" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="pn-total" checked={showTotal} onCheckedChange={setShowTotal} />
            <Label htmlFor="pn-total">Show the total, as in “3 / 12”</Label>
          </div>
        </>
      )}
    </ToolShell>
  );
};

export default PageNumbersPdf;
