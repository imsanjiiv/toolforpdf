import { Instagram, Linkedin, Youtube, Github, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "@/components/Logo";
import { getTool } from "@/lib/tools";

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const EMAIL = "sanjeev753304@gmail.com";
const GITHUB = "https://github.com/imsanjiiv";

const socials = [
  { Icon: Linkedin, href: "https://www.linkedin.com/in/imsanjiiv", label: "LinkedIn" },
  { Icon: Github, href: GITHUB, label: "GitHub" },
  { Icon: Instagram, href: "https://www.instagram.com/imsanjiiv", label: "Instagram" },
  { Icon: Youtube, href: "https://www.youtube.com/@imsanjiiv", label: "YouTube" },
  { Icon: XIcon, href: "https://x.com/imsanjiiv1", label: "X" },
  { Icon: Mail, href: `mailto:${EMAIL}`, label: "Email" },
];

const toolColumns = [
  ["merge-pdf", "split-pdf", "compress-pdf", "organize-pdf", "edit-pdf"],
  ["pdf-to-word", "word-to-pdf", "jpg-to-pdf", "pdf-to-jpg", "protect-pdf"],
];

const yellowHighlight = "transition-smooth hover:text-primary hover:[text-shadow:0_0_12px_hsl(var(--primary)/0.5)] focus-visible:text-primary";
const linkClass = `text-sm text-muted-foreground ${yellowHighlight}`;

const Footer = () => (
  <footer className="dark border-t border-border bg-card text-foreground">
    <div className="container py-10">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo size="large" />
          <p className="mt-3 text-sm text-muted-foreground">Your PDFs. Simplified.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {socials.map(({ Icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-foreground text-background transition-smooth hover:-translate-y-1 hover:border-primary hover:bg-primary hover:text-primary-foreground hover:shadow-[0_0_16px_hsl(var(--primary)/0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card">
                <Icon className="h-5 w-5" />
              </a>
            ))}
          </div>
        </div>

        {toolColumns.map((col, i) => (
          <nav key={i} aria-label={i === 0 ? "Popular tools" : "Convert and protect"}>
            <h2 className="mb-3 text-sm font-bold text-foreground">{i === 0 ? "Popular tools" : "Convert & protect"}</h2>
            <ul className="space-y-2">
              {col.map((slug) => (
                <li key={slug}>
                  <Link to={`/tools/${slug}`} className={linkClass}>{getTool(slug)?.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <nav aria-label="Information">
          <h2 className="mb-3 text-sm font-bold text-foreground">Information</h2>
          <ul className="space-y-2">
            <li><Link to="/privacy" className={linkClass}>Privacy Policy</Link></li>
            <li><Link to="/terms" className={linkClass}>Terms of Use</Link></li>
            <li>
              <a href={GITHUB} target="_blank" rel="noopener noreferrer" className={`${linkClass} flex items-center gap-1.5`}>
                <Github className="h-4 w-4" /> GitHub
              </a>
            </li>
            <li>
              <a href={`mailto:${EMAIL}`} className={`${linkClass} flex items-center gap-1.5 break-all`}>
                <Mail className="h-4 w-4 shrink-0" /> {EMAIL}
              </a>
            </li>
          </ul>
        </nav>
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-border pt-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} TOOL FOR PDF</p>
        <p>
          Designed &amp; Developed by{" "}
          <a href="https://imsanjiiv.github.io/" target="_blank" rel="noopener noreferrer" className={`font-semibold text-foreground underline-offset-4 hover:underline ${yellowHighlight}`}>
            Sanjeev Kumar
          </a>
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
