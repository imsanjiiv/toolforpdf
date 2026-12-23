import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import ToolShell, { ToolInput } from "@/components/tool/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import type { Anchor } from "@/lib/pdf/layout";
import { bytesOf, jobOpts, pdfOut, stem } from "@/lib/pdf/tool-helpers";

const Pad = ({ input, onChange }: { input: ToolInput; onChange: (png: Uint8Array | null) => void }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  const clear = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    onChange(null);
  };
  useEffect(clear, [input.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * e.currentTarget.width) / r.width, y: ((e.clientY - r.top) * e.currentTarget.height) / r.height };
  };
  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!last.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const p = point(e);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };
  const end = () => {
    if (!last.current) return;
    last.current = null;
    canvasRef.current?.toBlob(async (b) => b && onChange(new Uint8Array(await b.arrayBuffer())), "image/png");
  };

  return (
    <div>
      <Label>Draw your signature</Label>
      <div className="mt-1.5 rounded-xl border border-border bg-white">
        <canvas
          ref={canvasRef}
          width={900}
          height={300}
          aria-label="Signature drawing area"
          className="block w-full touch-none rounded-xl"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = point(e); draw(e); }}
          onPointerMove={draw}
          onPointerUp={end}
          onPointerCancel={end}
        />
      </div>
      <div className="mt-2 flex justify-end">
        <Button variant="ghost" size="sm" onClick={clear}><Eraser className="h-4 w-4" /> Clear</Button>
      </div>
    </div>
  );
};

const SignPdf = () => {
  const [png, setPng] = useState<Uint8Array | null>(null);
  const [page, setPage] = useState(1);
  const [anchor, setAnchor] = useState<Anchor>("br");
  const [width, setWidth] = useState(180);

  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to sign"
      dropHint="Draw your signature and place it on a page."
      actionLabel="Sign PDF"
      canRun={!!png && page >= 1 && width >= 20}
      notice="This places a drawing of your signature on the page. It is not a certificate-based digital signature and does not prove who signed the document."
      run={async ([input], ctx) => {
        const res = await runPdfJob("placeImage", { file: await bytesOf(input.file), png: png!.slice(), page, anchor, width }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-signed.pdf`)], title: `Signature placed on page ${page}` };
      }}
    >
      {([input]) => (
        <>
          <Pad input={input} onChange={setPng} />
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="sign-page">Page (1 to {input.pages ?? 1})</Label>
              <Input id="sign-page" type="number" min={1} max={input.pages ?? 1} value={page} onChange={(e) => setPage(Number(e.target.value))} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="sign-pos">Position</Label>
              <Select value={anchor} onValueChange={(v) => setAnchor(v as Anchor)}>
                <SelectTrigger id="sign-pos" className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="br">Bottom right</SelectItem>
                  <SelectItem value="bl">Bottom left</SelectItem>
                  <SelectItem value="tr">Top right</SelectItem>
                  <SelectItem value="tl">Top left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="sign-width">Width (points)</Label>
              <Input id="sign-width" type="number" min={20} max={600} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="mt-1.5" />
            </div>
          </div>
        </>
      )}
    </ToolShell>
  );
};

export default SignPdf;
