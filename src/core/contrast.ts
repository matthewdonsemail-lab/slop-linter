/** Red, green and blue from 0 to 255, and alpha from 0 to 1. */
export type Rgba = readonly [r: number, g: number, b: number, a: number];

export interface Contrast {
  /** What the text looks like once see-through colours are mixed, and what is behind it. */
  color: string;
  background: string;
  /** 1 is invisible and 21 is black on white. */
  ratio: number;
  /** The W3C's minimum for this size of text: 4.5, or 3 when it's large. */
  needed: 3 | 4.5;
  /** The closest colour that passes, on the same background. */
  suggestion: string;
}

const channel = (value: number) => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: Rgba) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

/** The W3C's contrast ratio: https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Paints one colour on top of another. */
export function over(top: Rgba, under: Rgba): Rgba {
  const alpha = top[3] + under[3] * (1 - top[3]);
  if (!alpha) return [0, 0, 0, 0];
  const mix = (i: 0 | 1 | 2) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / alpha;
  return [mix(0), mix(1), mix(2), alpha];
}

export const toHex = (color: Rgba) =>
  `#${[color[0], color[1], color[2]].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

export function fromHex(hex: string): Rgba {
  const long = hex.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(long.slice(at, at + 2), 16));
  return [r, g, b, 1];
}

/** Moves a colour towards black or white, whichever gets there sooner, until it passes. */
export function suggest(color: Rgba, background: Rgba, needed: number): string {
  const STEPS = 200;
  for (let step = 0; step <= STEPS; step++) {
    const passing = [0, 255]
      .map((end) => fromHex(toHex(over([end, end, end, step / STEPS], color))))
      .find((candidate) => contrastRatio(candidate, background) >= needed);
    if (passing) return toHex(passing);
  }
  return contrastRatio([0, 0, 0, 1], background) > contrastRatio([255, 255, 255, 1], background) ? "#000000" : "#ffffff";
}

/** W3C's "large": 24px, or 18.66px and bold. */
export const neededFor = (fontSize: number, fontWeight: number) =>
  fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700) ? 3 : 4.5;

/** Undefined when the text is readable. Both colours must be opaque. */
export function checkContrast(color: Rgba, background: Rgba, needed: 3 | 4.5 = 4.5): Contrast | undefined {
  const ratio = contrastRatio(color, background);
  if (ratio >= needed) return undefined;
  return {
    color: toHex(color),
    background: toHex(background),
    // Rounded down, so 4.49 never reads as a passing 4.5.
    ratio: Math.floor(ratio * 100) / 100,
    needed,
    suggestion: suggest(color, background, needed),
  };
}

export const describeContrast = (text: string, { color, background, ratio, needed, suggestion }: Contrast) =>
  `"${text}" is hard to read: ${color} on ${background} is ${ratio}:1 and needs ${needed}:1. Try ${suggestion}.`;
