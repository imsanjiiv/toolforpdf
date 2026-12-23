import { useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowRight, Globe, Lock, MonitorSmartphone, Search, ShieldCheck, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ToolCard from "@/components/ToolCard";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { searchTools, tools, ToolCategory } from "@/lib/tools";

type FilterValue = "all" | ToolCategory;

const filters: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "organize", label: "Organize PDF" },
  { value: "optimize", label: "Optimize PDF" },
  { value: "convert-to", label: "Convert to PDF" },
  { value: "convert-from", label: "Convert from PDF" },
  { value: "edit", label: "Edit PDF" },
  { value: "security", label: "PDF Security" },
];

// Only statements that are true of how the app works.
const features = [
  {
    icon: ShieldCheck,
    title: "Files stay on your device",
    desc: "Your documents are processed inside your browser. They are not uploaded to a server.",
    tint: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  },
  {
    icon: Globe,
    title: "Nothing to install",
    desc: "Open a tool and use it. No program to download and no account to create.",
    tint: "bg-purple-100 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
  },
  {
    icon: MonitorSmartphone,
    title: "Phone, tablet or computer",
    desc: "The tools adapt to your screen. Very large files work best on a computer.",
    tint: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    icon: Lock,
    title: "Standard PDF encryption",
    desc: "Protect PDF writes a real password-protected PDF using AES-256, readable by any PDF reader.",
    tint: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  },
];

const faqs = [
  {
    q: "Are my files uploaded anywhere?",
    a: "No. Every tool does its work inside your browser, on your own device. The only thing ever downloaded is program code — for example, text recognition fetches its language model the first time you use it. Your documents are not sent.",
  },
  {
    q: "Is there a file size limit?",
    a: "There is no fixed limit, but because the work happens on your device, it depends on its memory. Files of a few hundred megabytes can be slow or fail on phones; a computer handles them better.",
  },
  {
    q: "How does Protect PDF secure my file?",
    a: "It encrypts the PDF with AES-256, the strongest method in the PDF standard, and gives you an ordinary .pdf that asks for the password in any reader. A forgotten password cannot be recovered, and a short password can be guessed, so pick a long one.",
  },
  {
    q: "Why does a converted file look different from the original?",
    a: "A PDF stores where each letter sits on the page, not paragraphs, tables or slides. Converting to or from Word, Excel and PowerPoint therefore rebuilds the content rather than copying it. Each converter states what it keeps and what it leaves out.",
  },
  {
    q: "Can it read scanned PDFs?",
    a: "PDF to Word can recognise English text in scanned pages (OCR) when you switch that option on. Results depend on scan quality and should be checked. The other text converters need a PDF with real, selectable text.",
  },
];

const Index = () => {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const query = params.get("q") ?? "";
  const category = (filters.find((f) => f.value === params.get("category"))?.value ?? "all") as FilterValue;
  const visible = searchTools(query, category);

  const update = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value && value !== "all") next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/60 bg-gradient-hero">
          <div className="pointer-events-none absolute inset-0 bg-gradient-radial" aria-hidden />
          <div className="container relative py-14 text-center md:py-20">
            <h1 className="mx-auto max-w-3xl animate-fade-in-up font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl md:text-6xl">
              Every PDF Tool. <span className="text-primary-deep">One Powerful Place.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl animate-fade-in-up text-lg text-muted-foreground [animation-delay:80ms]">
              Merge, split, compress, convert and edit your PDFs with ease.
            </p>
            <div className="relative mx-auto mt-8 max-w-xl animate-fade-in-up [animation-delay:160ms]">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(e) => update("q", e.target.value)}
                placeholder={`Search ${tools.length} tools — try “compress” or “word”`}
                aria-label="Search PDF tools"
                className="h-14 rounded-2xl border-border bg-background pl-12 pr-12 text-base shadow-card [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button onClick={() => update("q", "")} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Tools */}
        <section id="all-tools" className="container scroll-mt-20 py-12 md:py-16">
          <h2 className="sr-only">All tools</h2>
          <div className="mb-8 flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Filter tools by category">
            {filters.map((f) => {
              const active = category === f.value;
              return (
                <button
                  key={f.value}
                  onClick={() => update("category", f.value)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm font-semibold transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent/50",
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <p className="mb-5 text-center text-sm text-muted-foreground" aria-live="polite">
            {visible.length === tools.length ? `${tools.length} tools` : `${visible.length} of ${tools.length} tools`}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((t) => (
              <ToolCard key={t.slug} tool={t} />
            ))}
          </div>

          {visible.length === 0 && (
            <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="font-semibold text-foreground">No tool matches “{query}”</p>
              <p className="mt-1 text-sm text-muted-foreground">Try a different word, or clear the search and filters.</p>
              <Button variant="soft" className="mt-4" onClick={() => setParams({}, { replace: true })}>Show all tools</Button>
            </div>
          )}
        </section>

        {/* How it works */}
        <section className="border-y border-border/60 bg-secondary/40">
          <div className="container py-14 md:py-20">
            <h2 className="mx-auto max-w-2xl text-center font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              How it works
            </h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="rounded-2xl border border-border/60 bg-card p-6 shadow-card transition-smooth hover:-translate-y-1 hover:shadow-card-hover">
                    <div className={cn("mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl", f.tint)}>
                      <Icon className="h-5 w-5" strokeWidth={2.25} />
                    </div>
                    <h3 className="font-display text-base font-bold text-foreground">{f.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="container py-14 md:py-20">
          <h2 className="text-center font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">Questions &amp; answers</h2>
          <Accordion type="single" collapsible className="mx-auto mt-8 max-w-3xl">
            {faqs.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger className="text-left text-base font-semibold">{f.q}</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <div className="mt-10 text-center">
            <Button asChild variant="hero" size="lg">
              <Link to="/tools/merge-pdf">Start with Merge PDF <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Index;
