import { defineConfig } from "tsdown";

export default defineConfig([
  {
    entry: ["src/index.ts", "src/eslint.ts", "src/oxlint.ts", "src/cli.ts"],
    platform: "node",
    dts: true,
    fixedExtension: false,
  },
  {
    // One script that runs in the page, for `slop-linter scan` and for a <script> tag.
    entry: { auto: "src/live/auto.ts" },
    format: "iife",
    platform: "browser",
    target: "chrome119",
    minify: true,
    dts: false,
    clean: false,
    deps: { alwaysBundle: [/.*/], onlyBundle: false },
    outputOptions: { entryFileNames: "auto.global.js" },
  },
]);
