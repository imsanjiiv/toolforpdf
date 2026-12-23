import { useState } from "react";
import ToolShell from "@/components/tool/ToolShell";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { formatBytes } from "@/lib/pdf/files";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";
import { cn } from "@/lib/utils";

type Mode = "lossless" | "light" | "balanced" | "strong";

const MODES: { value: Mode; name: string; text: string }[] = [
  { value: "light", name: "Low compression", text: "High quality. Photos are reduced only a little. Text stays sharp and selectable." },
  { value: "balanced", name: "Medium compression", text: "Balanced. Photos are reduced to a good screen quality. Text stays sharp and selectable." },
  { value: "strong", name: "High compression", text: "Smallest file. Photos are reduced further. Text stays sharp and selectable." },
  { value: "lossless", name: "Lossless", text: "Nothing visible changes. Text, links and photos are kept exactly; the file is repacked more tightly." },
];

const CompressPdf = () => {
  const [mode, setMode] = useState<Mode>("balanced");
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to compress"
      dropHint="Choose low, medium, high or lossless compression. Text is never turned into images."
      actionLabel="Compress PDF"
      notice="How much a PDF shrinks depends on what is inside it. Files made mostly of text, or already optimised, may not get smaller, in that case you are told so and no file is produced."
      run={async ([input], ctx) => {
        const res = await runPdfJob("compress", { file: await bytesOf(input.file), mode }, jobOpts(ctx));
        const info = res.info!;
        const sizes = { before: info.before as number, after: info.after as number };
        if (info.noGain) {
          return {
            files: [],
            title: "This PDF is already as small as we can make it",
            detail: (
              <>
                {mode === "lossless" ? "Lossless compression" : "Compression"} did not produce a smaller file than your original ({formatBytes(sizes.before)}), so nothing was saved.
                {mode === "lossless" && " Try Low, Medium or High compression if the document contains photos."}
              </>
            ),
          };
        }
        const notes: string[] = [];
        if (mode !== "lossless") {
          if (info.imagesRecompressed) notes.push(`${plural(info.imagesRecompressed, "photo")} reduced in size and quality.`);
          if (info.imagesConverted) notes.push("Images that were stored without loss were converted to JPEG.");
          if (!info.imageStepSupported) notes.push("Your browser could not resize the photos, so they keep their original resolution.");
          if (!notes.length) notes.push("This PDF has no photos that could be reduced, so only lossless optimisation was applied.");
          notes.push("Text and drawings are unchanged.");
        }
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-compressed.pdf`)], title: "PDF compressed", detail: notes.join(" ") || "No visible change to the document.", sizes };
      }}
    >
      {() => (
        <fieldset>
          <legend className="text-sm font-medium text-foreground">Compression</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {MODES.map((m) => (
              <label
                key={m.value}
                className={cn(
                  "cursor-pointer rounded-xl border-2 p-3 transition-smooth focus-within:ring-2 focus-within:ring-ring",
                  mode === m.value ? "border-primary bg-accent/50" : "border-border hover:border-primary/40",
                )}
              >
                <input type="radio" name="compress-mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="sr-only" />
                <span className="block text-sm font-semibold text-foreground">{m.name}</span>
                <span className="mt-1 block text-xs leading-snug text-muted-foreground">{m.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </ToolShell>
  );
};

export default CompressPdf;
