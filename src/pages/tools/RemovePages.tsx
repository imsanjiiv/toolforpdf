import { useEffect, useState } from "react";
import ToolShell, { ToolInput } from "@/components/tool/ToolShell";
import PageSelector from "@/components/tool/PageSelector";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { PdfError } from "@/lib/pdf/errors";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const Options = ({ input, selected, setSelected }: { input: ToolInput; selected: number[]; setSelected: (p: number[]) => void }) => {
  useEffect(() => setSelected([]), [input.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <PageSelector file={input.file} count={input.pages ?? 0} selected={selected} onChange={setSelected} label="Pages to remove" destructive />;
};

const RemovePages = () => {
  const [selected, setSelected] = useState<number[]>([]);
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to remove pages from"
      dropHint="Pick the pages you do not need."
      actionLabel="Remove pages"
      canRun={selected.length > 0}
      run={async ([input], ctx) => {
        const total = input.pages ?? 0;
        const drop = new Set(selected);
        const keep = Array.from({ length: total }, (_, i) => i + 1).filter((n) => !drop.has(n));
        if (!keep.length) throw new PdfError("invalid-input", "You cannot remove every page. Leave at least one.");
        const res = await runPdfJob("pick", { file: await bytesOf(input.file), groups: [keep] }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-trimmed.pdf`)], title: `${plural(drop.size, "page")} removed`, detail: `${plural(keep.length, "page")} left.` };
      }}
    >
      {([input]) => <Options input={input} selected={selected} setSelected={setSelected} />}
    </ToolShell>
  );
};

export default RemovePages;
