#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, styleText } from "node:util";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { describeContrast } from "./core/contrast.ts";
import { describe, type SlopRule } from "./core/findSlop.ts";
import type { LiveSlop } from "./live/auto.ts";

const HELP = `slop-linter: finds AI slop and hard-to-read colours on the page you have running

  slop-linter scan [url]        open the app in Chrome and mark the slop on it
  slop-linter scan --json       check it once without a window, print JSON, exit 1 if there is slop

  --cdp <url>   use a browser that is already open, started with --remote-debugging-port
  --help

Without a url it looks for your dev server: Next.js, Vite, TanStack Start, Remix, Astro, webpack.`;

/** Where each framework's dev server listens, checked in this order. */
const PORTS: [dependency: string, name: string, port: number][] = [
  ["next", "Next.js", 3000],
  ["@tanstack/react-start", "TanStack Start", 3000],
  ["@remix-run/react", "Remix", 5173],
  ["astro", "Astro", 4321],
  ["vite", "Vite", 5173],
  ["react-scripts", "webpack", 3000],
  ["webpack", "webpack", 8080],
];

/** Server-rendered copy shows up before React does, and the first scan can't name its component. */
const SETTLE_MS = 1000;

class UsageError extends Error {}

async function findDevServer(): Promise<string> {
  const manifest = await readFile(join(process.cwd(), "package.json"), "utf8").then(JSON.parse, () => ({}));
  const installed = { ...manifest.dependencies, ...manifest.devDependencies };
  const framework = PORTS.find(([dependency]) => dependency in installed);
  // A dev server moves up a port when its own is taken.
  const first = framework ? [framework[2], framework[2] + 1] : [];
  const ports = [...new Set([...first, ...PORTS.map(([, , port]) => port)])];

  const answers = await Promise.all(
    ports.map(async (port) => {
      const url = `http://localhost:${port}`;
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
        await response.body?.cancel();
        return response.headers.get("content-type")?.includes("text/html") ? url : undefined;
      } catch {
        return undefined;
      }
    }),
  );
  const url = answers.find(Boolean);
  if (!url) {
    throw new UsageError(`No ${framework?.[1] ?? "dev"} server found on ports ${ports.join(", ")}. Start your app, or pass its url.`);
  }
  return url;
}

async function openBrowser(cdp: string | undefined, headless: boolean): Promise<Browser> {
  if (cdp) return chromium.connectOverCDP(cdp);
  for (const channel of ["chrome", "msedge"]) {
    try {
      return await chromium.launch({ channel, headless });
    } catch (error) {
      if (!/not found|isn't installed/i.test(String(error))) throw error;
    }
  }
  throw new UsageError("Chrome isn't installed. Install it, or pass --cdp <url> for a browser that is already open.");
}

/** The tab already showing the app when we joined someone's browser, otherwise a new one. */
async function openPage(context: BrowserContext, url: string, script: string): Promise<Page> {
  const { origin } = new URL(url);
  const open = context.pages().find((page) => page.url().startsWith(`${origin}/`));
  const page = open ?? (await context.newPage());
  await page.addInitScript(script);
  if (open) {
    await open.bringToFront();
    await open.evaluate(script);
  } else {
    await page.goto(url, { waitUntil: "load" });
  }
  return page;
}

/** Next reports disk paths, like /C:/app/page.tsx. Shows them from here when they are under here. */
function fromHere(file: string): string {
  const path = file.replace(/^\/(?=[A-Za-z]:\/)/, "");
  const near = relative(process.cwd(), path);
  return isAbsolute(near) || near.startsWith("..") ? path : near;
}

function print(slop: LiveSlop) {
  const place = slop.file ? `${fromHere(slop.file)}${slop.line ? `:${slop.line}` : ""}` : "";
  const said = slop.contrast ? describeContrast(slop.text, slop.contrast) : describe(slop as { rule: SlopRule; text: string });
  console.log(`  ${styleText("yellow", said)}  ${styleText("cyan", slop.component)}  ${styleText("dim", place)}`);
}

async function scan(target: string | undefined, { cdp, json }: { cdp?: string; json?: boolean }): Promise<number> {
  const url = target ? new URL(/^https?:/.test(target) ? target : `http://${target}`).href : await findDevServer();
  const script = await readFile(fileURLToPath(new URL("auto.global.js", import.meta.url)), "utf8");
  // On stderr so --json stays clean, and always, because a guessed url can be some other app.
  console.error(`Scanning ${url}`);
  const browser = await openBrowser(cdp, Boolean(json));
  try {
    const context = (cdp && browser.contexts()[0]) || (await browser.newContext({ viewport: json ? undefined : null }));

    if (json) {
      const page = await openPage(context, url, script);
      // Apps often fetch their copy after load. A page that never goes quiet is scanned as it is.
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      const found = await page.evaluate(() => window.slopLinter!.scan());
      console.log(JSON.stringify(found, null, 2));
      return found.length ? 1 : 0;
    }

    const printed = new Set<string>();
    const latest = new Map<string, LiveSlop[]>();
    await context.exposeBinding("__slopLinterReport", ({ page }, found: LiveSlop[]) => {
      const path = new URL(page.url()).pathname;
      if (!latest.has(path)) setTimeout(flush, SETTLE_MS, path);
      latest.set(path, found);
    });
    const flush = (path: string) => {
      for (const slop of latest.get(path) ?? []) {
        const key = [path, slop.rule, slop.text, slop.file, slop.line].join("|");
        if (!printed.has(key)) print(slop);
        printed.add(key);
      }
      latest.delete(path);
    };
    console.log("Watching for slop. Close the tab or press Ctrl+C to stop.");
    const page = await openPage(context, url, script);
    await page.waitForEvent("close", { timeout: 0 });
    return 0;
  } finally {
    // For a browser we joined over CDP this only disconnects.
    await browser.close();
  }
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { cdp: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  const [command, url] = positionals;
  if (values.help || !command) {
    console.log(HELP);
    return 0;
  }
  if (command !== "scan") throw new UsageError(`Unknown command "${command}". Try: slop-linter scan`);
  return scan(url, values);
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error instanceof UsageError ? error.message : `slop-linter: ${error.message ?? error}`);
    process.exit(2);
  },
);
