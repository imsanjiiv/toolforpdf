import { defineConfig, type Plugin } from "vite";
import fs from "fs";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// Runtime files that must be served exactly as published, not bundled:
//  - pdf.js character maps, standard fonts and image decoders (/pdfjs)
//  - the Tesseract OCR worker and engine, which are loaded with importScripts (/ocr)
// They are served from node_modules in development and copied into dist in a build.
function vendorAssets(): Plugin {
  const modules = path.resolve(__dirname, "node_modules");
  const list = (dir: string) =>
    fs.readdirSync(path.join(modules, dir)).filter((n) => fs.statSync(path.join(modules, dir, n)).isFile()).map((n) => path.join(dir, n));
  const mounts: Record<string, string[]> = {
    "pdfjs/cmaps": list("pdfjs-dist/cmaps"),
    "pdfjs/standard_fonts": list("pdfjs-dist/standard_fonts"),
    "pdfjs/wasm": list("pdfjs-dist/wasm"),
    ocr: ["tesseract.js/dist/worker.min.js", "tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract.js-core/tesseract-core-lstm.wasm.js"],
  };
  const files = new Map<string, string>();
  for (const [mount, sources] of Object.entries(mounts)) {
    for (const src of sources) files.set(`${mount}/${path.basename(src)}`, path.join(modules, src));
  }
  const type = (f: string) => (f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream");
  return {
    name: "vendor-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = files.get(decodeURIComponent((req.url ?? "").split("?")[0]).replace(/^\//, ""));
        if (!file) return next();
        res.setHeader("Content-Type", type(file));
        fs.createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const [fileName, file] of files) this.emitFile({ type: "asset", fileName, source: fs.readFileSync(file) });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), vendorAssets(), mode === "development" && componentTagger()].filter(Boolean),
  worker: { format: "es" },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
