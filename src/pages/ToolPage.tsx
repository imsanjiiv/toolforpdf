import { lazy, Suspense } from "react";
import { useParams } from "react-router-dom";
import { Construction, Loader2 } from "lucide-react";
import ToolLayout from "@/components/ToolLayout";

const ComingSoon = () => (
  <div className="rounded-2xl border border-dashed border-border bg-secondary/40 p-12 text-center">
    <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary-deep">
      <Construction className="h-7 w-7" />
    </div>
    <h2 className="font-display text-2xl font-bold text-foreground">Coming soon</h2>
    <p className="mx-auto mt-2 max-w-md text-muted-foreground">This tool is on the way.</p>
  </div>
);

// Each tool is its own chunk, downloaded only when its page is opened.
const REGISTRY: Record<string, ReturnType<typeof lazy>> = {
  "merge-pdf": lazy(() => import("./tools/MergePdf")),
  "split-pdf": lazy(() => import("./tools/SplitPdf")),
  "rotate-pdf": lazy(() => import("./tools/RotatePdf")),
  "organize-pdf": lazy(() => import("./tools/OrganizePdf")),
  "compress-pdf": lazy(() => import("./tools/CompressPdf")),
  "repair-pdf": lazy(() => import("./tools/RepairPdf")),
  "jpg-to-pdf": lazy(() => import("./tools/JpgToPdf")),
  "word-to-pdf": lazy(() => import("./tools/WordToPdf")),
  "powerpoint-to-pdf": lazy(() => import("./tools/PowerPointToPdf")),
  "excel-to-pdf": lazy(() => import("./tools/ExcelToPdf")),
  "pdf-to-jpg": lazy(() => import("./tools/PdfToJpg")),
  "pdf-to-word": lazy(() => import("./tools/PdfToWord")),
  "pdf-to-powerpoint": lazy(() => import("./tools/PdfToPowerPoint")),
  "pdf-to-excel": lazy(() => import("./tools/PdfToExcel")),
  "edit-pdf": lazy(() => import("./tools/EditPdf")),
  "watermark-pdf": lazy(() => import("./tools/WatermarkPdf")),
  "protect-pdf": lazy(() => import("./tools/ProtectPdf")),
  "unlock-pdf": lazy(() => import("./tools/UnlockPdf")),
  "page-numbers": lazy(() => import("./tools/PageNumbersPdf")),
  "crop-pdf": lazy(() => import("./tools/CropPdf")),
  "extract-pages": lazy(() => import("./tools/ExtractPages")),
  "remove-pages": lazy(() => import("./tools/RemovePages")),
  "pdf-to-png": lazy(() => import("./tools/PdfToPng")),
  "nup-pdf": lazy(() => import("./tools/NupPdf")),
  "html-to-pdf": lazy(() => import("./tools/HtmlToPdf")),
  "sign-pdf": lazy(() => import("./tools/SignPdf")),
};

const ToolPage = () => {
  const { slug = "" } = useParams();
  const Comp = REGISTRY[slug];

  return (
    <ToolLayout>
      {Comp ? (
        <Suspense fallback={<div className="flex items-center justify-center gap-2 p-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading tool…</div>}>
          <Comp key={slug} />
        </Suspense>
      ) : (
        <ComingSoon />
      )}
    </ToolLayout>
  );
};

export default ToolPage;
