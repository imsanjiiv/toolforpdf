import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const JpgToPdf = () => {
  const [page, setPage] = useState<"fit" | "a4">("fit");
  return (
    <ToolShell
      accept={ACCEPT.images}
      multiple
      dropLabel="Select JPG or PNG images"
      dropHint="Each image becomes one page, in the order shown."
      actionLabel="Convert to PDF"
      notice="Images are placed in the PDF exactly as they are — they are not recompressed, so no quality is lost. Photos taken sideways on a phone are turned upright."
      run={async (inputs, ctx) => {
        const images = await Promise.all(inputs.map((i) => bytesOf(i.file)));
        const res = await runPdfJob("imagesToPdf", { images, page, margin: 24 }, jobOpts(ctx));
        const name = inputs.length === 1 ? `${stem(inputs[0].file)}.pdf` : "images.pdf";
        return { files: [pdfOut(res.files[0], name)], title: `${plural(inputs.length, "image")} converted`, detail: `${plural(inputs.length, "page")} in one PDF.` };
      }}
    >
      {() => (
        <div>
          <Label htmlFor="img-page">Page size</Label>
          <Select value={page} onValueChange={(v) => setPage(v as "fit" | "a4")}>
            <SelectTrigger id="img-page" className="mt-1.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="fit">Same size as each image</SelectItem>
              <SelectItem value="a4">A4, image fitted with a margin</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </ToolShell>
  );
};

export default JpgToPdf;
