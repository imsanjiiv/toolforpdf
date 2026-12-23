import { ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

/** Layout for plain text pages such as the privacy policy. */
const InfoPage = ({ title, updated, children }: { title: string; updated: string; children: ReactNode }) => (
  <div className="flex min-h-screen flex-col bg-background">
    <Header />
    <main className="container flex-1 py-10 md:py-14">
      <article className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-6 shadow-card sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Last updated: {updated}</p>
        <div className="mt-6 space-y-6 text-[15px] leading-relaxed text-muted-foreground [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
          {children}
        </div>
      </article>
    </main>
    <Footer />
  </div>
);

export default InfoPage;
