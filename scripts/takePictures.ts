// Takes the README's pictures from the example app and the website, so they always show what the
// tool really prints and draws. Run `npm run pictures`, which builds both first.
import { execFile, spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser } from "playwright-core";
import { createServer, preview } from "vite";

const root = join(import.meta.dirname, "..");
const docs = join(root, "docs");
const env = { ...process.env, FORCE_COLOR: "1" };
const font = (await readFile(join(root, "node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2"))).toString("base64");

const COLOURS: Record<string, string> = {
  "2": "opacity:.6",
  "1": "font-weight:700",
  "31": "color:#ff6b5e",
  "32": "color:#5bd68a",
  "33": "color:#ffb84d",
  "34": "color:#6cb0ff",
  "35": "color:#d79bff",
  "36": "color:#6fd3e0",
};

/** The terminal's colour codes as spans. */
function toHtml(output: string) {
  let styles: string[] = [];
  return output
    .split(/\x1b\[([\d;]*)m/)
    .map((part, i) => {
      if (i % 2 === 0) return part && `<span style="${styles.join(";")}">${part.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`;
      if (part.startsWith("38;")) {
        const [, kind, r, g, b] = part.split(";");
        styles.push(kind === "2" ? `color:rgb(${r},${g},${b})` : "color:#ffb84d");
      } else if (!part || part.split(";").includes("0") || part === "39" || part === "22") styles = [];
      else for (const code of part.split(";")) if (COLOURS[code]) styles.push(COLOURS[code]);
      return "";
    })
    .join("");
}

async function terminal(browser: Browser, command: string, output: string, name: string) {
  const page = await browser.newPage({ viewport: { width: 1240, height: 400 }, deviceScaleFactor: 2 });
  await page.setContent(`<style>
    @font-face { font-family: mono; src: url(data:font/woff2;base64,${font}); font-weight: 100 800; }
    body { margin: 0; background: #0c0c0c; }
    pre { box-sizing: border-box; width: 1240px; margin: 0; padding: 28px 32px; border: 1px solid #303030; color: #f4f4f4; font: 15px/1.65 mono; white-space: pre-wrap; }
  </style><pre><span style="opacity:.6">$</span> <b>${command}</b>\n${toHtml(output.trimEnd())}</pre>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator("pre").screenshot({ path: join(docs, name) });
  await page.close();
}

const app = await createServer({ root: join(root, "example"), logLevel: "error", server: { port: 5173 } });
await app.listen();
const site = await preview({ root: join(root, "site"), logLevel: "error", preview: { port: 4173 } });
const browser = await chromium.launch({ channel: "chrome", args: ["--remote-debugging-port=9333"] });
const folder = await mkdtemp(join(tmpdir(), "slop-linter-"));

try {
  // What `scan` prints, read from a real run that joins this browser.
  const scan = spawn(process.execPath, [join(root, "dist/cli.js"), "scan", app.resolvedUrls!.local[0], "--cdp", "http://127.0.0.1:9333"], { cwd: root, env });
  let printed = "";
  for (const stream of [scan.stdout, scan.stderr]) stream.on("data", (data) => (printed += data));
  const until = Date.now() + 15_000;
  while (!printed.includes("#767676") && Date.now() < until) await new Promise((done) => setTimeout(done, 100));
  await new Promise((done) => setTimeout(done, 300));
  scan.kill();
  await terminal(browser, "npx @listeningkit/slop-linter scan", printed, "scan.png");

  // The page itself, with the list open.
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
  await page.addInitScript({ path: join(root, "dist/auto.global.js") });
  await page.goto(app.resolvedUrls!.local[0]);
  await page.getByRole("button", { name: /hard to read/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(docs, "overlay.png") });

  // The same rules in a linter.
  const config = join(folder, "oxlintrc.json");
  const rules = { "slop/no-stock-phrase": "warn", "slop/no-hook-phrase": "warn", "slop/no-contrast-frame": "warn" };
  await writeFile(config, JSON.stringify({ jsPlugins: [join(root, "dist/oxlint.js")], categories: { correctness: "off" }, rules }));
  const linted = await new Promise<string>((done) =>
    execFile(process.execPath, [join(root, "node_modules/oxlint/bin/oxlint"), "-c", config, "src/App.jsx"], { cwd: join(root, "example"), env }, (_, out) => done(out)),
  );
  await terminal(browser, "npx oxlint src/App.jsx", linted, "oxlint.png");

  // The two parts of the website you can play with.
  const web = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5, reducedMotion: "reduce" });
  await web.goto(site.resolvedUrls!.local[0]);
  await web.addStyleTag({ content: ".top { visibility: hidden }" });
  for (const id of ["try", "colours"]) {
    const panel = web.locator(`section:has(#${id}) > :last-child`);
    await panel.scrollIntoViewIfNeeded();
    await web.waitForTimeout(500);
    await panel.screenshot({ path: join(docs, `${id}.png`) });
  }
} finally {
  await browser.close();
  await app.close();
  await site.close();
  await rm(folder, { recursive: true });
}
process.exit(0);
