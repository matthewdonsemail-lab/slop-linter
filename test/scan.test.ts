import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium, type Browser, type Page } from "playwright-core";
import { createServer, type ViteDevServer } from "vite";
import type { LiveSlop } from "../src/live/auto.ts";

// Runs the built page script and CLI, so `npm test` builds first.
const root = join(import.meta.dirname, "..");
let server: ViteDevServer;
let browser: Browser;
let page: Page;
let url: string;

before(async () => {
  server = await createServer({ root: join(root, "example"), logLevel: "error", server: { port: 5198 } });
  await server.listen();
  url = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ channel: "chrome" });
  page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.addInitScript({ path: join(root, "dist/auto.global.js") });
  await page.goto(url);
  await page.getByText("show more").waitFor();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const scan = () => page.evaluate(() => window.slopLinter!.scan());
const brief = (found: LiveSlop[]) => found.map((s) => `${s.component} ${s.file}:${s.line} ${s.text}`);

const ON_LOAD = [
  "Hero /src/App.jsx:18 In today's fast-paced world",
  "Hero /src/App.jsx:21 It's not just a tool, it's",
  "Card /src/App.jsx:8 Here's the thing",
  "Features /src/App.jsx:30 game changer",
  "App /src/App.jsx:57 Unlock the full potential",
];

test("finds slop on a running React app and who wrote it", async () => {
  assert.deepEqual(brief(await scan()), ON_LOAD);
});

test("picks up copy that appears later, and what you type", async () => {
  await page.getByText("show more").click();
  await page.getByRole("textbox").fill("Moreover, hello");
  const found = brief(await scan());
  assert.ok(found.includes("More /src/App.jsx:43 Let that sink in"), found.join("\n"));
  assert.ok(found.includes("More /src/App.jsx:45 Moreover"), found.join("\n"));
  // The overlay repaints by itself, without anyone calling scan().
  await page.getByRole("button", { name: "7 slop" }).waitFor();
});

test("paints squiggles without touching the page's markup", async () => {
  const painted = await page.evaluate(() => [...CSS.highlights.get("slop")!].map(String));
  assert.equal(painted.length, 6, "every finding but the textarea");
  assert.ok(painted.includes("In today's fast-paced world"), painted.join("\n"));
  assert.equal(await page.locator("#root [data-slop-linter]").count(), 0);
});

test("the list opens, selects, and turns off", async () => {
  await page.getByRole("button", { name: "7 slop" }).click();
  await page.getByRole("button", { name: "game changer" }).click();
  assert.deepEqual(await page.evaluate(() => [...CSS.highlights.get("slop-selected")!].map(String)), ["game changer"]);
  await page.getByRole("button", { name: "turn off" }).click();
  assert.equal(await page.evaluate(() => CSS.highlights.get("slop")!.size), 0);
});

test("cli prints json and exits 1 when there is slop", async () => {
  const { code, stdout } = await new Promise<{ code: unknown; stdout: string }>((done) =>
    execFile(process.execPath, [join(root, "dist/cli.js"), "scan", url, "--json"], (error, stdout) =>
      done({ code: error?.code ?? 0, stdout }),
    ),
  );
  assert.equal(code, 1);
  assert.deepEqual(brief(JSON.parse(stdout)), ON_LOAD);
});
