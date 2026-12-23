import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Tool, toolColor } from "@/lib/tools";
import { cn } from "@/lib/utils";

const ToolCard = ({ tool }: { tool: Tool }) => {
  const Icon = tool.icon;
  return (
    <Link
      to={`/tools/${tool.slug}`}
      className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-card transition-smooth hover:-translate-y-0.5 hover:border-primary hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className={cn("grid h-11 w-11 place-items-center rounded-xl", toolColor[tool.slug])}>
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
        <ArrowRight className="mt-1 h-4 w-4 text-muted-foreground/50 transition-smooth group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
      </div>
      <h3 className="mt-4 text-[15px] font-bold tracking-tight text-foreground">{tool.name}</h3>
      <p className="mt-1 text-sm leading-snug text-muted-foreground">{tool.description}</p>
    </Link>
  );
};

export default ToolCard;
