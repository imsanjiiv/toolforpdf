import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { eachPage } from "@/lib/convert/fromPdf";
import { ACCEPT } from "@/lib/pdf/accept";
import { canvasBlob, releaseCanvas, renderPage } from "@/lib/pdf/render";
import { plural, stem } from "@/lib/pdf/tool-helpers";
import type { OutputFile } from "@/components/tool/ResultPanel";

const PdfToJpg = () => {
  const [dpi, setDpi] = useState("150");
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF"
      dropHint="Every page is saved as a JPG image."
      actionLabel="Convert to JPG"
      notice="JPG is compact and best for photos and sharing. Very large pages are capped at 8192 pixels on the longer side."
      run={async ([input], ctx) => {
        const files: OutputFile[] = [];
        const name = stem(input.file);
        const pad = Math.max(2, String(input.pages ?? 1).length);
        await eachPage(input.file, ctx, "Rendering page", async (page, i) => {
          const canvas = await renderPage(page, Number(dpi) / 72);
          files.push({ name: `${name}-page-${String(i).padStart(pad, "0")}.jpg`, blob: await canvasBlob(canvas, "image/jpeg", 0.9) });
          releaseCanvas(canvas);
        });
        return { files, title: `${plural(files.length, "page")} converted to JPG`, zipName: `${name}-jpg.zip` };
      }}
    >
      {() => (
        <div>
          <Label htmlFor="img-dpi">Resolution</Label>
          <Select value={dpi} onValueChange={setDpi}>
            <SelectTrigger id="img-dpi" className="mt-1.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="96">Screen — 96 dpi (smallest files)</SelectItem>
              <SelectItem value="150">Standard — 150 dpi</SelectItem>
              <SelectItem value="300">Print — 300 dpi (largest files)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </ToolShell>
  );
};

export default PdfToJpg;
