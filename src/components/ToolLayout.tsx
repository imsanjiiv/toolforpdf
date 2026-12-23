import { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight, ShieldCheck } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { hasServer } from "@/lib/convert/server";
import { categoryLabel, getTool } from "@/lib/tools";
import ToolIcon from "@/components/ToolIcon";

interface Props {
  children: ReactNode;
}

const ToolLayout = ({ children }: Props) => {
  const { slug = "" } = useParams();
  const tool = getTool(slug);

  if (!tool) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="container flex-1 py-24 text-center">
          <h1 className="text-3xl font-extrabold">Tool not found</h1>
          <p className="mt-2 text-muted-foreground">This address does not match any of our PDF tools.</p>
          <Button asChild variant="hero" className="mt-6"><Link to="/#all-tools">See all tools</Link></Button>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="container py-6 md:py-8">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                <li><Link to="/" className="transition-smooth hover:text-foreground">Home</Link></li>
                <li aria-hidden><ChevronRight className="h-3.5 w-3.5" /></li>
                <li>
                  <Link to={`/?category=${tool.category}#all-tools`} className="transition-smooth hover:text-foreground">
                    {categoryLabel[tool.category]}
                  </Link>
                </li>
                <li aria-hidden><ChevronRight className="h-3.5 w-3.5" /></li>
                <li aria-current="page" className="font-medium text-foreground">{tool.name}</li>
              </ol>
            </nav>
            <div className="mt-5 flex items-center gap-4">
              <ToolIcon tool={tool} className="h-14 w-14" />
              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{tool.name}</h1>
                <p className="mt-0.5 text-muted-foreground">{tool.description}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="container py-8 md:py-10">
          <div className="mx-auto max-w-3xl">{children}</div>
          <p className="mx-auto mt-8 flex max-w-3xl items-center justify-center gap-2 text-center text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
            {hasServer() && ["word-to-pdf", "excel-to-pdf", "powerpoint-to-pdf", "pdf-to-word"].includes(slug)
              ? "Files are processed in your browser. A file is uploaded only if you choose the conversion server and agree."
              : "Files are processed locally in your browser. Nothing is uploaded."}
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default ToolLayout;
