import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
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
  "App /src/App.jsx:58 Unlock the full potential",
  "Features /src/App.jsx:32 Prices go up in March.",
];

test("finds slop on a running React app and who wrote it", async () => {
  assert.deepEqual(brief(await scan()), ON_LOAD);
});

test("picks up copy that appears later, and what you type", async () => {
  await page.getByText("show more").click();
  await page.getByRole("textbox").fill("Moreover, hello");
  const found = brief(await scan());
  assert.ok(found.includes("More /src/App.jsx:44 Let that sink in"), found.join("\n"));
  assert.ok(found.includes("More /src/App.jsx:46 Moreover"), found.join("\n"));
  // The overlay repaints by itself, without anyone calling scan().
  await page.getByRole("button", { name: "7 slop 1 hard to read" }).waitFor();
});

test("paints squiggles without touching the page's markup", async () => {
  const painted = await page.evaluate(() => [...CSS.highlights.get("slop")!].map(String));
  assert.equal(painted.length, 6, "every finding but the textarea");
  assert.ok(painted.includes("In today's fast-paced world"), painted.join("\n"));
  assert.equal(await page.locator("#root [data-slop-linter]").count(), 0);
});

test("the list opens, selects, and turns off", async () => {
  await page.getByRole("button", { name: "7 slop 1 hard to read" }).click();
  await page.getByRole("button", { name: "game changer" }).click();
  assert.deepEqual(await page.evaluate(() => [...CSS.highlights.get("slop-selected")!].map(String)), ["game changer"]);
  await page.getByRole("button", { name: "turn off" }).click();
  assert.equal(await page.evaluate(() => CSS.highlights.get("slop")!.size), 0);
  assert.equal(await page.getByRole("button", { name: "game changer" }).count(), 0);
});

test("says which colours are hard to read, and what to use instead", async () => {
  const faint = (await scan()).filter((s) => s.rule === "no-faint-text");
  assert.deepEqual(
    faint.map((s) => s.contrast),
    [{ color: "#b8b8b8", background: "#ffffff", ratio: 1.98, needed: 4.5, suggestion: "#767676" }],
  );
});

test("only judges colours it can be sure of", async () => {
  const other = await browser.newPage();
  await other.addInitScript({ path: join(root, "dist/auto.global.js") });
  await other.goto(url);
  await other.evaluate(() => {
    document.body.innerHTML = `
      <style>
        * { margin: 0; } body { background: #fff; color: #000; }
        .hero { position: relative; height: 80px; } .hero img { position: absolute; inset: 0; width: 100%; height: 100%; }
        .hero p { position: relative; } .veil { position: relative; } .veil::before { content: ""; position: absolute; inset: 0; background: #000; }
        .veil p { position: relative; } ::placeholder { color: #ccc; }
      </style>
      <p style="color:#999">flag: grey on white</p>
      <p style="color:#999;font-size:24px">flag: large but still under 3</p>
      <p style="color:#888;font-size:24px">fine: large text needs less</p>
      <p style="color:rgb(0 0 0 / .3)">flag: see-through black</p>
      <div style="opacity:.3"><p>flag: faded by its parent</p></div>
      <p style="color:oklch(0.8 0 0)">flag: a newer colour format</p>
      <div style="background:#000"><p style="color:#fff">fine: white on black</p><p style="color:#444">flag: dark on black</p></div>
      <div class="hero"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"><p style="color:#fff">fine: over a picture</p></div>
      <div style="background:linear-gradient(#000,#111)"><p style="color:#fff">fine: over a gradient</p></div>
      <div class="veil"><p style="color:#fff">fine: over a drawn layer</p></div>
      <p style="color:#fff">fine: invisible on purpose</p>
      <button disabled style="color:#ccc;background:#fff">fine: switched off</button>
      <p aria-hidden="true" style="color:#ccc">fine: decoration</p>
      <input placeholder="flag: a pale placeholder">
      <p data-slop-skip style="color:#ccc">fine: skipped</p>`;
  });
  const found = await other.evaluate(() => window.slopLinter!.scan());
  await other.close();
  assert.deepEqual(
    found.map((s) => s.text),
    ["flag: grey on white", "flag: large but still under 3", "flag: see-through black", "flag: faded by its parent", "flag: a newer colour format", "flag: dark on black", "flag: a pale placeholder"],
  );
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

test("cli picks the app in this folder when another one is running", async () => {
  const folder = await mkdtemp(join(tmpdir(), "slop-linter-"));
  await writeFile(join(folder, "package.json"), '{"name":"mine","devDependencies":{"vite":"8"}}');
  await writeFile(join(folder, "index.html"), "<title>mine</title><p>Here's the thing about bees.</p>");
  // Both start at Vite's usual port, so the second one has to move up.
  const other = await createServer({ root: join(root, "example"), logLevel: "error" });
  await other.listen();
  const mine = await createServer({ root: folder, configFile: false, logLevel: "error" });
  await mine.listen();
  try {
    const stderr = await new Promise<string>((done) =>
      execFile(process.execPath, [join(root, "dist/cli.js"), "scan", "--json"], { cwd: folder }, (_, __, stderr) => done(stderr)),
    );
    assert.match(stderr, /\(mine\)/);
  } finally {
    await Promise.all([mine.close(), other.close()]);
    await rm(folder, { recursive: true, force: true });
  }
});
