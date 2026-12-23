import { hasServer } from "@/lib/convert/server";
import { useEffect } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Check, Gift, MonitorSmartphone, Search, ShieldCheck, UserX, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ToolCard from "@/components/ToolCard";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { homepageFilter, searchTools, tools, ToolFilter } from "@/lib/tools";

const filters: { value: ToolFilter; label: string }[] = [
  { value: "organize", label: "Organize PDF" },
  { value: "convert-to", label: "Convert to PDF" },
  { value: "convert-from", label: "Convert from PDF" },
  { value: "optimize", label: "Optimize PDF" },
  { value: "edit", label: "Edit PDF" },
  { value: "security", label: "PDF Security" },
];

const trust = ["Free to use", "No sign-up required", "Local file processing"];

// Only statements that are true of how the app works.
const features = [
  {
    icon: ShieldCheck,
    title: "Privacy First",
    desc: hasServer() ? "Your documents are processed on your own device. Nothing is uploaded unless you choose the optional conversion server and agree to it." : "Your documents are processed on your own device. They are not uploaded to a server.",
    tint: "bg-tool-organize/10 text-tool-organize",
  },
  {
    icon: Gift,
    title: "Free to Use",
    desc: "Every tool is free. No paid plan and no watermark added to your files.",
    tint: "bg-tool-optimize/10 text-tool-optimize",
  },
  {
    icon: UserX,
    title: "No Registration",
    desc: "There is no account to create and nothing to install. Open a tool and start.",
    tint: "bg-tool-convert-from/10 text-tool-convert-from",
  },
  {
    icon: MonitorSmartphone,
    title: "Browser-Based Processing",
    desc: "Works in the browser on phones, tablets and computers. Very large files work best on a computer.",
    tint: "bg-tool-edit/10 text-tool-edit",
  },
];

const faqs = [
  {
    q: "Is ToolForPDF free to use?",
    a: "Yes. Every tool is free, with no paid plan, and no watermark is added to your files.",
  },
  {
    q: "Do I need to create an account?",
    a: "No. There is no sign-up or login. Open a tool, choose your file and download the result.",
  },
  {
    q: "Are my PDF files safe and private?",
    a: hasServer() ? "Your files are processed inside your browser, on your own device. A document is uploaded only if you choose the optional conversion server for a Word, Excel, PowerPoint or PDF to Word conversion and tick the box agreeing to it; it is deleted from the server straight after conversion." : "Your files are processed inside your browser, on your own device, and are not uploaded to a server. The only things downloaded are program code and, the first time you use text recognition, its language model.",
  },
  {
    q: "Can I use ToolForPDF on mobile devices?",
    a: "Yes. The site adapts to phones and tablets. Because the work happens on your device, very large files can be slow or fail on a phone; a computer handles them better.",
  },
  {
    q: "Which file formats are supported?",
    a: "You can turn JPG and PNG images, Word (.docx), PowerPoint (.pptx), Excel (.xlsx, .xls), CSV and HTML into PDF, and turn PDFs into JPG, PNG, Word, PowerPoint and Excel files. Older .doc and .ppt files are not supported. Each converter states what it keeps and what it leaves out.",
  },
];

const Index = () => {
  const [params, setParams] = useSearchParams();
  const { hash, key } = useLocation();
  const query = params.get("q") ?? "";
  const requested = params.get("category");
  const category = homepageFilter(requested);
  const visible = searchTools(query, category);

  const update = (name: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value && value !== "all") next.set(name, value);
      else next.delete(name);
      return next;
    }, { replace: true });

  // Runs on every navigation, so a menu link to a section scrolls there even when the hash is unchanged.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, key]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <section className="container pb-6 pt-10 text-center md:pb-8 md:pt-14">
          <h1 className="mx-auto max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Simplify Your PDF Workflow.
            <span className="mt-2 block">
              <span className="inline-block rounded-xl bg-primary px-3 py-1 text-primary-foreground">Every Tool. One Place.</span>
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground md:text-lg">
            Merge, convert, compress, edit and organize your PDF documents effortlessly.
          </p>
          <div className="relative mx-auto mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => update("q", e.target.value)}
              placeholder={`Search ${tools.length} tools, try “compress” or “word”`}
              aria-label="Search PDF tools"
              className="h-[52px] rounded-2xl border-border bg-card pl-12 pr-12 text-base shadow-card [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button onClick={() => update("q", "")} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-muted-foreground">
            {trust.map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-success" strokeWidth={3} aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </section>

        {/* Tools */}
        <section id="all-tools" className="container scroll-mt-16 pb-14 pt-4 md:pb-16">
          <h2 className="mb-2 text-center text-xl font-bold text-foreground">Choose a tool category</h2>
          <p className="mb-5 text-center text-sm text-muted-foreground">Select a tag to see the PDF tools you need.</p>
          <div className="mb-6 flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Filter tools by category">
            {filters.map((f) => {
              const active = category === f.value || (category === "convert" && f.value.startsWith("convert"));
              return (
                <button
                  key={f.value}
                  onClick={() => update("category", f.value)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm font-semibold transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <p className="mb-4 text-center text-sm text-muted-foreground" aria-live="polite">
            {visible.length === tools.length ? `${tools.length} tools` : `${visible.length} of ${tools.length} tools`}
          </p>

          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {visible.map((t) => (
              <ToolCard key={t.slug} tool={t} />
            ))}
          </div>

          {visible.length === 0 && (
            <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <p className="font-semibold text-foreground">{query ? `No tool matches “${query}”` : "No tools here"}</p>
              <p className="mt-1 text-sm text-muted-foreground">Try a different word or choose another category tag.</p>
              <Button variant="soft" className="mt-4" onClick={() => update("q", "")}>Clear search</Button>
            </div>
          )}
        </section>

        {/* Why choose */}
        <section className="border-y border-border bg-card">
          <div className="container py-12 md:py-14">
            <h2 className="text-center text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Why choose ToolForPDF</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="rounded-2xl border border-border bg-background p-5">
                    <div className={cn("mb-4 grid h-11 w-11 place-items-center rounded-xl", f.tint)}>
                      <Icon className="h-5 w-5" strokeWidth={2} />
                    </div>
                    <h3 className="text-base font-bold text-foreground">{f.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="container py-12 md:py-14">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Frequently asked questions</h2>
          <Accordion type="single" collapsible className="mx-auto mt-8 max-w-3xl space-y-3">
            {faqs.map((f) => (
              <AccordionItem key={f.q} value={f.q} className="rounded-2xl border border-border bg-card px-5 shadow-card">
                <AccordionTrigger className="text-left text-base font-semibold hover:no-underline">{f.q}</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Index;
