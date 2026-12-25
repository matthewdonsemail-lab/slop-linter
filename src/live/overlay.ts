import type { Contrast } from "../core/contrast.ts";
import type { Place } from "./locate.ts";
import type { LiveRule, PageSlop } from "./scanPage.ts";

type Placed = PageSlop & Place;

const RED = "#ff6b61";
const AMBER = "#ffb84d";
const INK = "#0c0c0c";

const RULES: Record<LiveRule, string> = {
  "no-stock-phrase": "stock phrase",
  "no-hook-phrase": "stock hook",
  "no-contrast-frame": "it's not x, it's y",
  "no-faint-text": "hard to read",
};

const isFaint = ({ rule }: Placed) => rule === "no-faint-text";

const PAGE_CSS = `
::highlight(slop) { text-decoration: underline wavy #fa2b40 2px; text-underline-offset: 3px; }
::highlight(slop-faint) { text-decoration: underline dotted #d97706 2px; text-underline-offset: 3px; }
::highlight(slop-selected) { background-color: #ffe08a; color: #0c0c0c; }`;

const UI_CSS = `
:host { all: initial; color-scheme: dark; }
* { box-sizing: border-box; }
canvas { position: fixed; inset: 0; pointer-events: none; z-index: 2147483646; }
.box { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; width: min(400px, calc(100vw - 32px));
  display: flex; flex-direction: column; align-items: flex-end; gap: 8px; pointer-events: none;
  font: 500 14px/1.4 Inter, system-ui, sans-serif; color: #fafafa; }
.box > * { pointer-events: auto; }
button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; }
button:focus-visible { outline: 2px solid ${RED}; outline-offset: -2px; }
.bar { display: flex; background: ${INK}; border: 1px solid #484848; font-weight: 600; box-shadow: 0 8px 24px rgb(0 0 0 / .35); }
.bar button { min-height: 40px; padding: 8px 14px; }
.bar button + button { border-left: 1px solid #484848; color: #d3d3d3; }
.bar button:hover { background: #292929; }
.bar i { display: inline-block; width: 8px; height: 8px; margin-right: 7px; background: ${RED}; }
.bar i.faint { margin-left: 12px; background: ${AMBER}; }
ul { list-style: none; margin: 0; padding: 0; width: 100%; max-height: min(420px, 55vh); overflow: auto;
  background: ${INK}; border: 1px solid #484848; box-shadow: 0 8px 24px rgb(0 0 0 / .35); }
li + li { border-top: 1px solid #303030; }
li button { display: block; width: 100%; padding: 11px 14px; border-left: 3px solid ${RED}; text-align: left; overflow-wrap: anywhere; }
li.faint button { border-color: ${AMBER}; }
li button:hover, li button[aria-current=true] { background: #292929; }
li b { display: block; font-weight: 600; }
li span { color: #aeaeae; font-size: 12px; }
.colors { display: flex; align-items: center; gap: 8px; margin: 7px 0 3px; color: #d3d3d3; font-size: 12px; }
.colors em { padding: 3px 8px; border: 1px solid #484848; font: 600 13px/1.3 Menlo, Consolas, monospace; }
.none { padding: 12px 14px; }
[hidden] { display: none !important; }`;

/** Next reports whole disk paths. The last folders are enough to know the file by. */
const shorten = (file: string) => file.split("/").slice(-3).join("/");

function sheet(css: string) {
  const styles = new CSSStyleSheet();
  styles.replaceSync(css);
  return styles;
}

export function createOverlay() {
  const pageSheet = sheet(PAGE_CSS);
  const host = document.createElement("div");
  host.setAttribute("data-slop-linter", "");
  const shadow = host.attachShadow({ mode: "open" });
  shadow.adoptedStyleSheets = [sheet(UI_CSS)];

  const canvas = document.createElement("canvas");
  const box = document.createElement("div");
  box.className = "box";
  const list = document.createElement("ul");
  list.hidden = true;
  const bar = document.createElement("div");
  bar.className = "bar";
  const count = document.createElement("button");
  const power = document.createElement("button");
  bar.append(count, power);
  box.append(list, bar);
  shadow.append(canvas, box);

  let slop: Placed[] = [];
  let selected: Placed | undefined;
  let off = false;
  let frame: number | undefined;

  count.onclick = () => {
    list.hidden = !list.hidden;
    render();
  };
  power.onclick = () => {
    off = !off;
    list.hidden = list.hidden || off;
    render();
  };

  // ---- outlines, one per element, labelled with the component that wrote it ----

  function draw() {
    frame = undefined;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    if (off) return;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.font = "11px Menlo, Consolas, monospace";

    for (const [element, found] of Map.groupBy(slop, (s) => s.element)) {
      const { x, y, width, height } = element.getBoundingClientRect();
      if (!width || !height || y > innerHeight || y + height < 0 || x > innerWidth || x + width < 0) continue;
      const active = selected?.element === element;
      const color = found.every(isFaint) ? AMBER : RED;
      ctx.strokeStyle = color;
      ctx.lineWidth = active ? 3 : 1;
      ctx.fillStyle = `${color}${active ? "2b" : "12"}`;
      ctx.beginPath();
      ctx.rect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(width), Math.round(height));
      ctx.fill();
      ctx.stroke();

      const label = `${found[0].component} ×${found.length}`;
      // On the right, because the line above usually ends before it gets there.
      const labelWidth = ctx.measureText(label).width + 8;
      const left = Math.max(0, Math.min(x + width, innerWidth) - labelWidth);
      const top = Math.max(0, y - 15);
      ctx.fillStyle = color;
      ctx.fillRect(left, top, labelWidth, 15);
      ctx.fillStyle = INK;
      ctx.fillText(label, left + 4, top + 11);
    }
  }

  function redraw() {
    frame ??= requestAnimationFrame(draw);
  }
  addEventListener("scroll", redraw, { capture: true, passive: true });
  addEventListener("resize", redraw);
  const resized = new ResizeObserver(redraw);

  // ---- squiggles, painted by the browser so the page's own markup is never touched ----

  function paint(name: string, found: Placed[], priority: number) {
    const highlight = new Highlight(...found.flatMap((s) => s.range ?? []));
    highlight.priority = priority;
    CSS.highlights.set(name, highlight);
  }

  function select(item: Placed) {
    selected = item;
    item.element.scrollIntoView({ block: "center", behavior: "smooth" });
    render();
  }

  /** The colours as they are now, and the nearest ones that can be read. */
  function swatches({ color, background, ratio, needed, suggestion }: Contrast) {
    const colors = document.createElement("div");
    colors.className = "colors";
    const swatch = (hex: string) => {
      const sample = document.createElement("em");
      sample.textContent = hex;
      sample.style.cssText = `color:${hex};background:${background}`;
      return sample;
    };
    colors.append(swatch(color), `${ratio}:1, needs ${needed}`, "→", swatch(suggestion));
    return colors;
  }

  function row(item: Placed) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    const words = document.createElement("b");
    words.textContent = `“${item.text}”`;
    const where = document.createElement("span");
    where.textContent = [RULES[item.rule], item.component, item.file && `${shorten(item.file)}${item.line ? `:${item.line}` : ""}`]
      .filter(Boolean)
      .join(" · ");
    button.append(words);
    if (item.contrast) button.append(swatches(item.contrast));
    button.append(where);
    li.className = isFaint(item) ? "faint" : "";
    button.setAttribute("aria-current", String(item === selected));
    button.onclick = () => select(item);
    li.append(button);
    return li;
  }

  function render() {
    const faint = slop.filter(isFaint);
    const copy = slop.filter((s) => !isFaint(s));
    paint("slop-faint", off ? [] : faint, 0);
    paint("slop", off ? [] : copy, 1);
    paint("slop-selected", off || !selected ? [] : [selected], 2);
    const dot = (name = "") => Object.assign(document.createElement("i"), { className: name });
    if (off) count.replaceChildren("slop off");
    else if (!slop.length) count.replaceChildren("no slop");
    else count.replaceChildren(...(copy.length ? [dot(), `${copy.length} slop`] : []), ...(faint.length ? [dot("faint"), `${faint.length} hard to read`] : []));
    count.setAttribute("aria-expanded", String(!list.hidden));
    power.textContent = off ? "turn on" : "turn off";
    if (!list.hidden) {
      const scrolled = list.scrollTop;
      const none = document.createElement("li");
      none.className = "none";
      none.textContent = "nothing on this page sounds like ai, and it can all be read.";
      list.replaceChildren(...(slop.length ? slop.map(row) : [none]));
      list.scrollTop = scrolled;
    }
    redraw();
  }

  return {
    show(found: Placed[], roots: ShadowRoot[]) {
      // React can throw out unknown nodes when it takes over the whole document.
      if (!host.isConnected) {
        document.documentElement.append(host);
        resized.observe(document.documentElement);
      }
      for (const root of [document, ...roots]) {
        if (!root.adoptedStyleSheets.includes(pageSheet)) root.adoptedStyleSheets.push(pageSheet);
      }
      const before = selected;
      selected = before && found.find((s) => s.element === before.element && s.rule === before.rule && s.text === before.text);
      slop = found;
      render();
    },
  };
}

