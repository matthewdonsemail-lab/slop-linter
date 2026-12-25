import { checkContrast, neededFor, over, type Contrast, type Rgba } from "../core/contrast.ts";

const PICTURES = "img, video, canvas, svg, picture, iframe, object, embed";

const parsed = new Map<string, Rgba>();
let pixel: CanvasRenderingContext2D | undefined;

/** Lets the browser read the colour, so oklch(), color-mix() and names all work. */
function toRgba(color: string): Rgba {
  let rgba = parsed.get(color);
  if (!rgba) {
    pixel ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = "#0000";
    pixel.fillStyle = color;
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
    parsed.set(color, (rgba = [r, g, b, a / 255]));
  }
  return rgba;
}

const parentOf = (element: Element): Element | null => {
  if (element.assignedSlot) return element.assignedSlot;
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
};

const fade = ([r, g, b, a]: Rgba, by: number): Rgba => [r, g, b, a * by];
const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

interface Layer {
  background: Rgba;
  opacity: number;
  /** A picture, gradient, filter or running animation: the real colour can't be read from the styles. */
  unknown: boolean;
}

/** Reads what each piece of text looks like against what is behind it. Make a new one for every scan. */
export function createColorReader() {
  const layers = new Map<Element, Layer>();
  /** Things that can sit behind text without being its parent. */
  let loose: { element: Element; box: DOMRect }[] | undefined;

  function layerOf(element: Element): Layer {
    let layer = layers.get(element);
    if (layer) return layer;
    const style = getComputedStyle(element);
    const painted = (pseudo: string) => {
      const { content, position, backgroundColor, backgroundImage } = getComputedStyle(element, pseudo);
      return (
        content !== "none" &&
        content !== "normal" &&
        (position === "absolute" || position === "fixed") &&
        (backgroundImage !== "none" || toRgba(backgroundColor)[3] > 0)
      );
    };
    layer = {
      background: toRgba(style.backgroundColor),
      opacity: Number(style.opacity),
      unknown:
        style.backgroundImage !== "none" ||
        style.filter !== "none" ||
        style.mixBlendMode !== "normal" ||
        painted("::before") ||
        painted("::after") ||
        element.getAnimations().some(({ playState }) => playState === "running"),
    };
    layers.set(element, layer);
    return layer;
  }

  function findLoose(roots: Iterable<Document | ShadowRoot>) {
    const found: { element: Element; box: DOMRect }[] = [];
    for (const root of roots) {
      for (const element of root.querySelectorAll("*")) {
        if (element.closest("[data-slop-linter]")) continue;
        const { position, visibility } = getComputedStyle(element);
        if (visibility === "hidden") continue;
        const positioned = position === "absolute" || position === "fixed" || position === "sticky";
        if (!element.matches(PICTURES) && !(positioned && (layerOf(element).background[3] > 0 || layerOf(element).unknown))) continue;
        const box = element.getBoundingClientRect();
        if (box.width && box.height) found.push({ element, box });
      }
    }
    return found;
  }

  /** Undefined when the text is fine, and also when its background can't be known. */
  function check(element: Element, box: DOMRect, roots: Iterable<Document | ShadowRoot>, pseudo?: string): Contrast | undefined {
    if (box.width <= 1 || box.height <= 1) return undefined;
    if (element.closest(":disabled, [aria-disabled=true], [aria-hidden=true]")) return undefined;
    const style = getComputedStyle(element, pseudo);
    if (style.visibility === "hidden") return undefined;

    // Work outwards. Each parent paints its background under both, then fades both together.
    let behind: Rgba = [0, 0, 0, 0];
    let text = toRgba(style.webkitTextFillColor || style.color);
    let solid: Element | undefined;
    const parents = new Set<Element>();
    for (let parent: Element | null = element; parent; parent = parentOf(parent)) {
      parents.add(parent);
      const { background, opacity, unknown } = layerOf(parent);
      if (unknown && behind[3] < 0.995) return undefined;
      behind = over(behind, background);
      text = over(text, background);
      if (opacity < 1) {
        behind = fade(behind, opacity);
        text = fade(text, opacity);
      }
      if (behind[3] >= 0.995) solid ??= parent;
      else solid = undefined;
    }
    const page = toRgba("Canvas");
    behind = over(behind, page);
    text = over(text, page);
    const contrast = checkContrast(text, behind, neededFor(parseFloat(style.fontSize), Number(style.fontWeight)));
    // Under 1.05 it is meant to be invisible, like text waiting to fade in.
    if (!contrast || contrast.ratio < 1.05) return undefined;

    // A picture may be what is really behind it, unless a solid parent sits in between.
    loose ??= findLoose(roots);
    const covered = loose.some((other) => !parents.has(other.element) && !element.contains(other.element) && overlaps(other.box, box) && !hidden(other.element));
    return covered ? undefined : contrast;

    /** Whether the solid parent sits in front of it. The page itself never does. */
    function hidden(other: Element) {
      return solid !== undefined && solid !== document.documentElement && solid !== document.body && !solid.contains(other);
    }
  }

  return { check };
}
