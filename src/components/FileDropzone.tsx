import { useDropzone } from "react-dropzone";
import { UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onFiles: (files: File[]) => void;
  accept?: Record<string, string[]>;
  multiple?: boolean;
  label?: string;
  hint?: string;
  compact?: boolean;
  disabled?: boolean;
}

const FileDropzone = ({ onFiles, accept, multiple = true, label, hint, compact, disabled }: Props) => {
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
        "flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-gradient-hero text-center transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact ? "p-5" : "p-10",
        isDragActive ? "scale-[1.01] border-primary bg-accent" : "border-border hover:border-primary/60 hover:bg-accent/40",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input {...getInputProps()} aria-label={label ?? "Choose files"} />
      {!compact && (
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow">
          <UploadCloud className="h-8 w-8" />
        </div>
      )}
      <p className={cn("font-display font-bold text-foreground", compact ? "text-sm" : "text-lg")}>
        {isDragActive ? "Drop to add" : (label ?? "Click or drop files here")}
      </p>
      {!compact && (
        <p className="mt-1 text-sm text-muted-foreground">{hint ?? "Your files stay on your device — nothing is uploaded."}</p>
      )}
    </div>
  );
};

export default FileDropzone;
