import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const WatermarkPdf = () => {
  const [text, setText] = useState("CONFIDENTIAL");
  const [opacity, setOpacity] = useState(30);
  const [size, setSize] = useState(60);
  const [angle, setAngle] = useState(45);
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to watermark"
      dropHint="Stamp a line of text across the centre of every page."
      actionLabel="Add watermark"
      canRun={text.trim().length > 0}
      notice="The watermark is written with a built-in font, so it supports Latin letters, digits and common punctuation. Anyone with a PDF editor can remove a watermark; it is a label, not protection."
      run={async ([input], ctx) => {
        const res = await runPdfJob("watermark", { file: await bytesOf(input.file), text, size, opacity: opacity / 100, angle }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-watermarked.pdf`)], title: `Watermark added to ${plural(input.pages ?? 0, "page")}` };
      }}
    >
      {() => (
        <>
          <div>
            <Label htmlFor="wm-text">Watermark text</Label>
            <Input id="wm-text" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label>Opacity: {opacity}%</Label>
            <Slider value={[opacity]} min={5} max={100} step={1} onValueChange={(v) => setOpacity(v[0])} className="mt-2" aria-label="Opacity" />
          </div>
          <div>
            <Label>Font size: {size}pt</Label>
            <Slider value={[size]} min={20} max={140} step={2} onValueChange={(v) => setSize(v[0])} className="mt-2" aria-label="Font size" />
          </div>
          <div>
            <Label>Rotation: {angle}°</Label>
            <Slider value={[angle]} min={-90} max={90} step={5} onValueChange={(v) => setAngle(v[0])} className="mt-2" aria-label="Rotation" />
          </div>
          <div className="relative grid h-48 place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-white" aria-hidden>
            <span style={{ fontSize: Math.min(size, 64), opacity: opacity / 100, transform: `rotate(${-angle}deg)`, color: "#f2bf00", fontWeight: 800, fontFamily: "Helvetica, Arial, sans-serif", whiteSpace: "nowrap" }}>
              {text}
            </span>
          </div>
        </>
      )}
    </ToolShell>
  );
};

export default WatermarkPdf;
