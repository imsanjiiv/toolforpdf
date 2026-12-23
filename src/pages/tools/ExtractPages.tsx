import { useEffect, useState } from "react";
import ToolShell, { ToolInput } from "@/components/tool/ToolShell";
import PageSelector from "@/components/tool/PageSelector";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const Options = ({ input, selected, setSelected }: { input: ToolInput; selected: number[]; setSelected: (p: number[]) => void }) => {
  useEffect(() => setSelected([]), [input.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <PageSelector file={input.file} count={input.pages ?? 0} selected={selected} onChange={setSelected} label="Pages to extract" />;
};

const ExtractPages = () => {
  const [selected, setSelected] = useState<number[]>([]);
  return (
    <ToolShell
      accept={ACCEPT.pdf}
      dropLabel="Select a PDF to extract pages from"
      dropHint="Pick the pages you want and save them as a new PDF."
      actionLabel="Extract pages"
      canRun={selected.length > 0}
      run={async ([input], ctx) => {
        const keep = selected;
        const res = await runPdfJob("pick", { file: await bytesOf(input.file), groups: [keep] }, jobOpts(ctx));
        return { files: [pdfOut(res.files[0], `${stem(input.file)}-extracted.pdf`)], title: `${plural(keep.length, "page")} extracted` };
      }}
    >
      {([input]) => <Options input={input} selected={selected} setSelected={setSelected} />}
    </ToolShell>
  );
};

export default ExtractPages;
