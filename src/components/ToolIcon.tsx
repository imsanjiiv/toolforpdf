import { tools, type Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const formatLabels: Record<string, string> = {
  "jpg-to-pdf": "JPG",
  "word-to-pdf": "DOC",
  "powerpoint-to-pdf": "PPT",
  "excel-to-pdf": "XLS",
  "html-to-pdf": "HTML",
  "pdf-to-jpg": "JPG",
  "pdf-to-png": "PNG",
  "pdf-to-word": "DOC",
  "pdf-to-powerpoint": "PPT",
  "pdf-to-excel": "XLS",
};

const iconPalette = ["blue", "coral", "violet", "emerald", "amber", "rose", "cyan", "indigo"];

/** A filled document, folded corner and action badge shared by every tool display. */
const ToolIcon = ({ tool, className }: { tool: Tool; className?: string }) => {
  const Action = tool.icon;
  const format = formatLabels[tool.slug];
  const colour = iconPalette[Math.max(0, tools.findIndex((item) => item.slug === tool.slug)) % iconPalette.length];
  return (
    <svg
      viewBox="0 0 56 56"
      className={cn("h-12 w-12 shrink-0", className)}
      style={{ color: `hsl(var(--tool-icon-${colour}))` }}
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-testid={`tool-icon-${tool.slug}`}
    >
      <path d="M11 4h22l12 12v30a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5Z" fill="currentColor" />
      <path d="M33 4v8a4 4 0 0 0 4 4h8L33 4Z" fill="hsl(var(--tool-icon-foreground))" fillOpacity="0.5" />
      <path d="M14 15h10M14 21h17" stroke="hsl(var(--tool-icon-foreground))" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
      <text x="13" y="36" fill="hsl(var(--tool-icon-foreground))" fontFamily="Inter, sans-serif" fontSize={format === "HTML" ? 9 : 11} fontWeight="800" letterSpacing="0.2">
        {format ?? "PDF"}
      </text>
      <circle cx="42" cy="42" r="12" fill="hsl(var(--card))" />
      <circle cx="42" cy="42" r="10.5" fill="currentColor" fillOpacity="0.12" />
      <Action x="34" y="34" width="16" height="16" strokeWidth="2.4" color="currentColor" />
    </svg>
  );
};

export default ToolIcon;