import { useDropzone } from "react-dropzone";
import { UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onFiles: (files: File[]) => void;
  accept?: Record<string, string[]>;
  multiple?: boolean;
  label?: string;
  hint?: string;
  /** Accepted formats in words, e.g. "PDF". */
  formats?: string;
  compact?: boolean;
  disabled?: boolean;
}

const FileDropzone = ({ onFiles, accept, multiple = true, label, hint, formats, compact, disabled }: Props) => {
  // Files are validated by their content after the drop, so a wrong file gets a clear message
  // instead of being silently ignored by the picker.
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (accepted, rejected) => onFiles([...accepted, ...rejected.map((r) => r.file)]),
    accept,
    multiple,
    disabled,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-card text-center transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact ? "flex-row gap-2 p-4" : "px-6 py-12",
        isDragActive ? "border-primary bg-accent" : "border-border hover:border-primary hover:bg-accent/40",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input {...getInputProps()} aria-label={label ?? "Choose files"} />
      {compact ? (
        <UploadCloud className="h-4 w-4 text-muted-foreground" />
      ) : (
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <UploadCloud className="h-7 w-7" />
        </div>
      )}
      <p className={cn("font-display font-bold text-foreground", compact ? "text-sm" : "text-lg")}>
        {isDragActive ? "Drop to add" : (label ?? "Click or drop files here")}
      </p>
      {!compact && (
        <>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{hint ?? "Your files stay on your device — nothing is uploaded."}</p>
          <span className="mt-5 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-card">
            {multiple ? "Choose files" : "Choose file"}
          </span>
          <p className="mt-3 text-xs text-muted-foreground">or drag and drop {multiple ? "them" : "it"} here</p>
          <p className="mt-4 max-w-md text-xs text-muted-foreground" data-testid="dropzone-info">
            {formats && <>Accepted: <span className="font-semibold text-foreground">{formats}</span> · </>}
            No fixed size limit — very large files depend on your device's memory.
          </p>
        </>
      )}
    </div>
  );
};

export default FileDropzone;
