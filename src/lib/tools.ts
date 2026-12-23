import {
  Combine, Scissors, FileDown, FileUp, Image as ImageIcon, FileImage,
  FileText, Presentation, FileSpreadsheet, Minimize2, RotateCw,
  Lock, Unlock, Stamp, PenLine, FileSearch, ListOrdered,
  Hash, Crop, FileOutput, FileMinus2, Images, LayoutGrid, Code2, Signature,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type ToolCategory = "organize" | "optimize" | "convert-to" | "convert-from" | "edit" | "security";

export interface Tool {
  slug: string;
  name: string;
  description: string;
  icon: LucideIcon;
  category: ToolCategory;
  available: boolean;
}

export const categoryLabel: Record<ToolCategory, string> = {
  organize: "Organize PDF",
  optimize: "Optimize PDF",
  "convert-to": "Convert to PDF",
  "convert-from": "Convert from PDF",
  edit: "Edit PDF",
  security: "PDF Security",
};

export const tools: Tool[] = [
  // Organize
  { slug: "merge-pdf", name: "Merge PDF", description: "Combine several PDFs into one, in the order you choose.", icon: Combine, category: "organize", available: true },
  { slug: "split-pdf", name: "Split PDF", description: "Split a PDF by page ranges or into single pages.", icon: Scissors, category: "organize", available: true },
  { slug: "rotate-pdf", name: "Rotate PDF", description: "Turn single pages or the whole document.", icon: RotateCw, category: "organize", available: true },
  { slug: "organize-pdf", name: "Organize PDF", description: "Reorder, rotate and remove pages.", icon: ListOrdered, category: "organize", available: true },
  { slug: "extract-pages", name: "Extract Pages", description: "Save the pages you pick as a new PDF.", icon: FileOutput, category: "organize", available: true },
  { slug: "remove-pages", name: "Remove Pages", description: "Delete the pages you do not need.", icon: FileMinus2, category: "organize", available: true },
  { slug: "nup-pdf", name: "N-up Pages", description: "Place several pages on one sheet.", icon: LayoutGrid, category: "organize", available: true },

  // Optimize
  { slug: "compress-pdf", name: "Compress PDF", description: "Make a PDF smaller, losslessly or by reducing photos.", icon: Minimize2, category: "optimize", available: true },
  { slug: "repair-pdf", name: "Repair PDF", description: "Rebuild a damaged PDF and recover its pages.", icon: FileSearch, category: "optimize", available: true },

  // Convert TO PDF
  { slug: "jpg-to-pdf", name: "JPG to PDF", description: "Turn JPG and PNG images into a PDF.", icon: ImageIcon, category: "convert-to", available: true },
  { slug: "word-to-pdf", name: "Word to PDF", description: "Convert DOCX documents to PDF.", icon: FileText, category: "convert-to", available: true },
  { slug: "powerpoint-to-pdf", name: "PowerPoint to PDF", description: "Export the text of PPTX slides to PDF.", icon: Presentation, category: "convert-to", available: true },
  { slug: "excel-to-pdf", name: "Excel to PDF", description: "Turn XLSX, XLS or CSV sheets into PDF tables.", icon: FileSpreadsheet, category: "convert-to", available: true },
  { slug: "html-to-pdf", name: "HTML to PDF", description: "Lay out HTML markup on PDF pages.", icon: Code2, category: "convert-to", available: true },

  // Convert FROM PDF
  { slug: "pdf-to-jpg", name: "PDF to JPG", description: "Save every page as a JPG image.", icon: FileImage, category: "convert-from", available: true },
  { slug: "pdf-to-png", name: "PDF to PNG", description: "Save every page as a lossless PNG image.", icon: Images, category: "convert-from", available: true },
  { slug: "pdf-to-word", name: "PDF to Word", description: "Turn PDF text into an editable DOCX, with OCR for scans.", icon: FileDown, category: "convert-from", available: true },
  { slug: "pdf-to-powerpoint", name: "PDF to PowerPoint", description: "Turn every page into a slide.", icon: FileUp, category: "convert-from", available: true },
  { slug: "pdf-to-excel", name: "PDF to Excel", description: "Place the text of each page into worksheet cells.", icon: FileSpreadsheet, category: "convert-from", available: true },

  // Edit
  { slug: "edit-pdf", name: "Edit PDF", description: "Add text, shapes, images and drawings to a PDF.", icon: PenLine, category: "edit", available: true },
  { slug: "watermark-pdf", name: "Watermark", description: "Stamp a line of text across every page.", icon: Stamp, category: "edit", available: true },
  { slug: "page-numbers", name: "Page Numbers", description: "Number the pages in the corner you choose.", icon: Hash, category: "edit", available: true },
  { slug: "crop-pdf", name: "Crop PDF", description: "Trim the margins of your pages.", icon: Crop, category: "edit", available: true },
  { slug: "sign-pdf", name: "Sign PDF", description: "Draw your signature and place it on a page.", icon: Signature, category: "edit", available: true },

  // Security
  { slug: "protect-pdf", name: "Protect PDF", description: "Encrypt a PDF with a password (AES-256).", icon: Lock, category: "security", available: true },
  { slug: "unlock-pdf", name: "Unlock PDF", description: "Remove the password from a PDF you can open.", icon: Unlock, category: "security", available: true },
];

// A varied palette so icons never stay fixed to a single (yellow) hue.
// Each entry pairs a soft tinted background with a vivid foreground.
const iconPalette: string[] = [
  "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  "bg-purple-100 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
  "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300",
  "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300",
  "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  "bg-lime-100 text-lime-600 dark:bg-lime-500/15 dark:text-lime-300",
  "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-300",
  "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
  "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300",
  "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  "bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-300",
];

const pickRandom = () => iconPalette[Math.floor(Math.random() * iconPalette.length)];

// Per-tool randomized colors (stable for the lifetime of the module load).
export const toolColor: Record<string, string> = tools.reduce((acc, t) => {
  acc[t.slug] = pickRandom();
  return acc;
}, {} as Record<string, string>);

// Category fallback colors — also randomized, kept for ToolLayout header.
export const categoryColor: Record<ToolCategory, string> = {
  organize: pickRandom(),
  optimize: pickRandom(),
  "convert-to": pickRandom(),
  "convert-from": pickRandom(),
  edit: pickRandom(),
  security: pickRandom(),
};

export const getTool = (slug: string) => tools.find((t) => t.slug === slug);

/** Extra words people search for, per tool. */
const keywords: Record<string, string> = {
  "merge-pdf": "combine join append",
  "split-pdf": "separate divide cut",
  "compress-pdf": "reduce size shrink smaller optimize",
  "protect-pdf": "password encrypt lock secure",
  "unlock-pdf": "password decrypt remove",
  "jpg-to-pdf": "png image photo picture",
  "pdf-to-jpg": "image picture export",
  "pdf-to-png": "image picture export",
  "word-to-pdf": "docx doc",
  "pdf-to-word": "docx doc ocr scan text",
  "excel-to-pdf": "xlsx xls csv spreadsheet",
  "pdf-to-excel": "xlsx spreadsheet table",
  "powerpoint-to-pdf": "pptx ppt slides",
  "pdf-to-powerpoint": "pptx ppt slides",
  "organize-pdf": "reorder rearrange sort delete",
  "nup-pdf": "multiple pages per sheet print",
  "sign-pdf": "signature esign",
  "page-numbers": "number numbering",
  "repair-pdf": "fix recover corrupt damaged broken",
  "crop-pdf": "trim margins",
  "watermark-pdf": "stamp",
  "edit-pdf": "annotate text draw highlight",
};

/** Tools matching a free-text query (every word must match) and an optional category. */
export function searchTools(query: string, category: ToolCategory | "all" = "all"): Tool[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tools.filter((t) => {
    if (category !== "all" && t.category !== category) return false;
    const hay = `${t.name} ${t.description} ${categoryLabel[t.category]} ${keywords[t.slug] ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
