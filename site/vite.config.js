import { cpSync } from "node:fs";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative, so it works on slop-linter.pages.dev and under github.io/slop-linter/.
  base: "./",
  plugins: [
    react(),
    // The README's pictures load from the website, because GitHub's picture server often fails in Asia.
    { name: "readme-pictures", closeBundle: () => cpSync(join(import.meta.dirname, "../docs"), join(import.meta.dirname, "../site-dist/docs"), { recursive: true }) },
  ],
  build: {
    outDir: "../site-dist",
    emptyOutDir: true,
    // The demo labels each block with its component, so the names have to survive.
    rolldownOptions: { output: { keepNames: true } },
  },
});
