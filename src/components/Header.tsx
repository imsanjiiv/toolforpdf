import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { getTool } from "@/lib/tools";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

const nav = [
  { label: "Home", to: "/", key: "home" },
  { label: "All Tools", to: "/#all-tools", key: "all" },
  { label: "Organize PDF", to: "/?category=organize#all-tools", key: "organize" },
  { label: "Convert PDF", to: "/?category=convert#all-tools", key: "convert" },
  { label: "Edit PDF", to: "/?category=edit#all-tools", key: "edit" },
  { label: "PDF Security", to: "/?category=security#all-tools", key: "security" },
];

const Header = () => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const { slug } = useParams();

  // The section the visitor is in: the chosen filter on the home page, or the open tool's category.
  const category = pathname === "/" ? params.get("category") : getTool(slug ?? "")?.category;
  const current = category ? (category.startsWith("convert") ? "convert" : category) : pathname === "/" ? "home" : "";

  const linkClass = (key: string, mobile = false) =>
    cn(
      "rounded-lg font-medium transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      mobile ? "px-3 py-2.5 text-sm" : "px-3 py-2 text-sm",
      current === key ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
    );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/80 backdrop-blur-md">
      <div className="container flex h-14 items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.key} to={n.to} className={linkClass(n.key)} aria-current={current === n.key ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button
            className="grid h-10 w-10 place-items-center rounded-lg border border-border text-foreground lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background lg:hidden">
          <nav className="container flex flex-col gap-1 py-3" aria-label="Mobile">
            {nav.map((n) => (
              <Link key={n.key} to={n.to} onClick={() => setOpen(false)} className={linkClass(n.key, true)}>
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
