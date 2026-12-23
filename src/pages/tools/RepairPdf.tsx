import ToolShell from "@/components/tool/ToolShell";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural, stem } from "@/lib/pdf/tool-helpers";

const RepairPdf = () => (
  <ToolShell
    accept={ACCEPT.pdf}
    lenient
    dropLabel="Select a damaged PDF"
    dropHint="The file's structure is rebuilt and every page that can still be read is recovered."
    actionLabel="Repair PDF"
    notice="Repair fixes broken file structure — a damaged index, a file cut off during download, invalid entries. It cannot bring back content that is missing from the file."
    run={async ([input], ctx) => {
      const res = await runPdfJob("repair", { file: await bytesOf(input.file) }, jobOpts(ctx));
      const info = res.info!;
      return {
        files: [pdfOut(res.files[0], `${stem(input.file)}-repaired.pdf`)],
        title: `${plural(info.pages, "page")} recovered`,
        detail: info.problems ? "Problems were found in the file's structure and a clean copy was written." : "No structural problems were found. A freshly rewritten copy is ready anyway.",
      };
    }}
  />
);

export default RepairPdf;
