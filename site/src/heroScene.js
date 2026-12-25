import { findSlop } from "../../src/core/findSlop.ts";

// The hero: sloppy copy set in dots, with a line sweeping down it. What turns red is whatever the
// real linter finds in the words, so change them freely.
const COPY = [
  "In today's fast-paced world, teams need tools.",
  "It's not just a product, it's a movement.",
  "Let's unlock the full potential of your data.",
  "Our seamless platform is a real game changer.",
  "Here's the thing. Moreover, it works.",
].join(" ");
const FAINT = ["tools.", "data."];

const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((n) => (n + 0.5) / 64);
const PAPER = [250, 250, 250];
const RED = [255, 107, 97];
const AMBER = [255, 184, 77];
const ASH = [96, 96, 96];
const [WORD, SLOP, PALE] = [1, 2, 3];

const SWEEP = 6;
const HOLD = 3.5;

/** Sets the copy at this size, and notes which dots are letters, slop or squiggle. */
function typeset(w, h) {
  const size = Math.round(Math.max(17, Math.min(w / 13, h / 9)));
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.font = `800 ${size}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = "alphabetic";
  const space = ctx.measureText(" ").width * 0.8;
  const line = Math.round(size * 1.42);
  const slop = findSlop(COPY);
  const kind = new Uint8Array(w * h);
  const squiggle = new Uint8Array(w * h);

  let [x, y, at] = [Math.round(w * 0.028), Math.round(h * 0.13 + size), 0];
  const left = x;
  for (const word of COPY.split(" ")) {
    const width = Math.ceil(ctx.measureText(word).width * 0.94);
    if (x + width > w - left) [x, y] = [left, y + line];
    if (y - size > h) break;
    ctx.fillText(word, x, y, width);
    const marked = slop.find(({ start, end }) => at < end && at + word.length > start);
    const what = marked ? SLOP : FAINT.includes(word) ? PALE : WORD;
    // Carry the line under the gap when the phrase goes on into the next word.
    const right = x + width + (marked && at + word.length < marked.end ? space : 0);
    for (let row = Math.max(0, y - size); row < Math.min(h, y + size * 0.4); row++) {
      for (let col = Math.floor(x); col < Math.min(w, right); col++) kind[row * w + col] = what;
    }
    if (what !== WORD) {
      for (let col = Math.floor(x); col < Math.min(w, right); col++) {
        const wave = what === SLOP ? Math.round(Math.sin(col * 0.75) * 1.5) : 0;
        const row = y + Math.round(size * 0.26) + wave;
        if (what === PALE && col % 4 > 1) continue;
        for (const thick of [0, 1]) if (row + thick < h) squiggle[(row + thick) * w + col] = 1;
      }
    }
    x += width + space;
    at += word.length + 1;
  }
  const { data } = ctx.getImageData(0, 0, w, h);
  const letters = new Float32Array(w * h);
  for (let i = 0; i < letters.length; i++) letters[i] = data[i * 4 + 3] / 255;
  return { letters, kind, squiggle };
}

export function createHeroScene() {
  let set;
  let key;
  return (ctx, w, h, seconds, still, end) => {
    const ready = document.fonts.check('800 20px "JetBrains Mono Variable"');
    if (key !== `${w}x${h}${ready}`) {
      key = `${w}x${h}${ready}`;
      set = typeset(w, h);
    }
    const { letters, kind, squiggle } = set;
    const time = still ? SWEEP : seconds % (SWEEP + HOLD);
    const line = still ? h * 2 : (time / SWEEP) * h * 1.05;
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const read = y < line;
      const near = Math.max(0, 1 - Math.abs(line - y) / 9);
      // Gone by `end`, where the headline starts.
      const fade = Math.min(1, Math.max(0, (end - y) / (h * 0.16)));
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const what = kind[i];
        let level = 0.035 + near * 0.16;
        let tone = near > 0.05 ? RED : ASH;
        if (Math.abs(line - y) < 1) level = 1;
        if (letters[i] > 0.35) {
          if (what === PALE) [level, tone] = read ? [0.95, AMBER] : [0.3, ASH];
          else if (read) [level, tone] = what === SLOP ? [1, RED] : [0.42, PAPER];
          else [level, tone] = [0.8 + near, PAPER];
        } else if (read && squiggle[i]) [level, tone] = [1, what === PALE ? AMBER : RED];
        if (level * fade <= BAYER[(y & 7) * 8 + (x & 7)]) continue;
        image.data.set(tone, i * 4);
        image.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  };
}
