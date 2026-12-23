import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const NupPdf = () => {
  const [layout, setLayout] = useState("4");
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF"
      dropHint="Place several pages on each A4 sheet to save paper."
      actionLabel="Build N-up PDF"
      notice="Pages are scaled down to fit and stay sharp (they are not converted to images). Links and form fields on the original pages are not kept."
      run={async ([input], ctx) => {
        const res = await runPdfJob("nup", { file: await bytesOf(input.file), layout }, jobOpts(ctx));
        const sheets = Math.ceil((input.pages ?? 0) / Number(layout));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-${layout}up.pdf`)], title: `${layout} pages per sheet`, detail: `${plural(sheets, "sheet")} of A4.` };
      }}
    >
      {() => (
        <div>
          <Label htmlFor="nup-layout">Pages per sheet</Label>
          <Select value={layout} onValueChange={setLayout}>
            <SelectTrigger id="nup-layout" className="mt-1.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="2">2 — side by side (landscape)</SelectItem>
              <SelectItem value="4">4 — 2 × 2 (portrait)</SelectItem>
              <SelectItem value="6">6 — 3 × 2 (landscape)</SelectItem>
              <SelectItem value="9">9 — 3 × 3 (portrait)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </ToolShell>
  );
};

export default NupPdf;
