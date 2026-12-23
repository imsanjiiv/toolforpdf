import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getTool } from "@/lib/tools";

const SITE = "https://toolforpdf.lovable.app";
const HOME_TITLE = "Tool For PDF | Every PDF Tool in One Place";
const HOME_DESCRIPTION = "Merge, split, compress, convert, protect and edit PDFs in your browser. 26 tools, no sign-up, and your files stay on your device.";

/** Enhances rendered pages; the static document remains the app-level crawler fallback. */
const PageMetadata = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const tool = pathname.startsWith("/tools/") ? getTool(pathname.slice(7)) : undefined;
    const info = pathname === "/privacy" ? "Privacy Policy" : pathname === "/terms" ? "Terms of Use" : undefined;
    const valid = pathname === "/" || !!tool || !!info;
    const title = tool ? `${tool.name} | TOOL FOR PDF` : info ? `${info} | TOOL FOR PDF` : valid ? HOME_TITLE : "Page not found | TOOL FOR PDF";
    const description = tool ? tool.description : info ? `${info} for TOOL FOR PDF. ${HOME_DESCRIPTION}` : HOME_DESCRIPTION;
    const url = `${SITE}${pathname}`;

    const meta = (attribute: "name" | "property", key: string, content: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attribute, key);
        document.head.appendChild(tag);
      }
      tag.content = content;
    };

    document.title = title;
    meta("name", "description", description);
    meta("property", "og:title", title);
    meta("property", "og:description", description);
    meta("property", "og:url", url);
    meta("name", "twitter:title", title);
    meta("name", "twitter:description", description);
    meta("name", "robots", valid ? "index, follow" : "noindex, follow");

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (valid) {
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }
      canonical.href = url;
    } else canonical?.remove();
  }, [pathname]);
  return null;
};

export default PageMetadata;