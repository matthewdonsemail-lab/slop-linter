import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative, so it works on slop-linter.pages.dev and under github.io/slop-linter/.
  base: "./",
  plugins: [react()],
  build: {
    outDir: "../site-dist",
    emptyOutDir: true,
    // The demo labels each block with its component, so the names have to survive.
    rolldownOptions: { output: { keepNames: true } },
  },
});
