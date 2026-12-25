import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative, so it works under github.io/slop-linter/ and on a domain of its own.
  base: "./",
  plugins: [react()],
  build: {
    outDir: "../site-dist",
    emptyOutDir: true,
    // The demo labels each block with its component, so the names have to survive.
    rolldownOptions: { output: { keepNames: true } },
  },
});
