// Records the website's "How it works" scene as docs/scroll.gif, a frame at a time so it never
// stutters. Run `npm run gif`, which builds the site first. Needs ffmpeg.
import { mkdtemp, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { preview } from "vite";

const FPS = 20;
const root = join(import.meta.dirname, "..");
const folder = await mkdtemp(join(tmpdir(), "slop-linter-"));
const site = await preview({ root: join(root, "site"), logLevel: "error", preview: { port: 4174 } });
const browser = await chromium.launch({ channel: "chrome" });

try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 700 } });
  await page.clock.install();
  await page.goto(site.resolvedUrls!.local[0]);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(2500);
  const [start, length] = await page.evaluate(() => {
    const { top, height } = document.querySelector(".story")!.getBoundingClientRect();
    return [top + scrollY, height - innerHeight];
  });

  // [seconds, how far through the scene]: down from the headline, then through each step with a pause to read.
  const moves: [number, number][] = [[1.1, 0], ...[0.97, 1.97, 2.97, 3.97].flatMap((at): [number, number][] => [[1.9, at], [0.7, at]]), [0.8, 3.97]];
  let n = 0;
  const shoot = async (y: number) => {
    await page.evaluate((y) => scrollTo(0, y), y);
    await page.clock.runFor(1000 / FPS);
    await page.evaluate((ms) => {
      for (const motion of document.getAnimations()) {
        motion.pause();
        motion.currentTime = Number(motion.currentTime) + ms;
      }
    }, 1000 / FPS);
    await page.screenshot({ path: join(folder, `${String(n++).padStart(4, "0")}.png`) });
  };
  for (let i = 0; i < FPS * 0.9; i++) await shoot(0);
  let from = 0;
  for (const [seconds, at] of moves) {
    const to = start + (at / 4) * length;
    const frames = Math.round(seconds * FPS);
    for (let i = 1; i <= frames; i++) {
      const k = i / frames;
      await shoot(from + (to - from) * (k * k * (3 - 2 * k)));
    }
    from = to;
  }
  const colours = "split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", `${FPS}`, "-i", join(folder, "%04d.png"), "-vf", colours, join(root, "docs/scroll.gif")]);
  console.log(`docs/scroll.gif, ${(n / FPS).toFixed(1)} seconds`);
} finally {
  await browser.close();
  await site.close();
  await rm(folder, { recursive: true });
}
process.exit(0);
