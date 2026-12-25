import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";

const root = join(import.meta.dirname, "..");

test("the website passes its own linter, apart from the sloppy demo, and fits a phone", async () => {
  const server = await preview({ root: join(root, "site"), logLevel: "error", preview: { port: 5199 } });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1280, 375]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.addInitScript({ path: join(root, "dist/auto.global.js") });
      await page.goto(server.resolvedUrls!.local[0]);
      const found = await page.evaluate(() => window.slopLinter!.scan());
      const demo = new Set(["SloppyHero", "FeatureCard", "Pricing"]);
      assert.equal(found.filter((s) => demo.has(s.component)).length, 8);
      assert.deepEqual(found.filter((s) => !demo.has(s.component)), []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `scrolls sideways at ${width}`);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
});
