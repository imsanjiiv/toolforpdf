import ToolShell from "@/components/tool/ToolShell";
import { ACCEPT } from "@/lib/pdf/accept";
import { runPdfJob } from "@/lib/pdf/client";
import { bytesOf, jobOpts, pdfOut, plural } from "@/lib/pdf/tool-helpers";

const MergePdf = () => (
  <ToolShell
    accept={ACCEPT.pdf}
    multiple
    minFiles={2}
    dropLabel="Select PDF files to merge"
    dropHint="Drop several PDFs. They are joined in the order shown — you can reorder them."
    actionLabel="Merge PDFs"
    notice="Pages keep their original size, orientation and quality. Bookmarks from the source files are not carried into the merged file."
    run={async (inputs, ctx) => {
      const files = await Promise.all(inputs.map((i) => bytesOf(i.file)));
      const res = await runPdfJob("merge", { files }, jobOpts(ctx));
      const pages = inputs.reduce((n, i) => n + (i.pages ?? 0), 0);
      return { files: [pdfOut(res.files[0], "merged.pdf")], title: `${inputs.length} PDFs merged`, detail: `${plural(pages, "page")} in one file.` };
    }}
  />
);

export default MergePdf;
