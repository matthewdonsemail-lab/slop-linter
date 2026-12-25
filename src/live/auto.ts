import { locate, type Place } from "./locate.ts";
import { createOverlay } from "./overlay.ts";
import { scanPage, watchShadowRoots, type PageSlop } from "./scanPage.ts";

export type LiveSlop = Pick<PageSlop, "rule" | "text" | "contrast"> & Place;

declare global {
  interface Window {
    slopLinter?: { scan(): Promise<LiveSlop[]> };
    /** Set by `slop-linter scan`, which prints what the page finds. */
    __slopLinterReport?(found: LiveSlop[]): void;
  }
}

const RESCAN_MS = 200;

function start() {
  const overlay = createOverlay();
  const watched = new WeakSet<Node>();
  let timer: number | undefined;
  let latest = 0;

  const watch = (root: Node) => {
    if (watched.has(root)) return;
    watched.add(root);
    new MutationObserver(schedule).observe(root, { childList: true, characterData: true, subtree: true });
    root.addEventListener("input", schedule);
  };

  async function scan(): Promise<LiveSlop[]> {
    clearTimeout(timer);
    timer = undefined;
    const run = ++latest;
    const { slop, roots } = scanPage();
    roots.forEach(watch);
    const placed = await Promise.all(slop.map(async (s) => ({ ...s, ...(await locate(s.element)) })));
    // A newer scan may have finished first while this one was looking up source lines.
    if (run === latest) overlay.show(placed, roots);
    const found = placed.map(({ rule, text, contrast, component, file, line }) => ({ rule, text, contrast, component, file, line }));
    window.__slopLinterReport?.(found);
    return found;
  }

  function schedule() {
    timer ??= window.setTimeout(scan, RESCAN_MS);
  }

  window.slopLinter = { scan };
  watchShadowRoots(schedule);
  watch(document);
  // Showing and hiding by class changes what is readable without touching the tree.
  addEventListener("transitionend", schedule);
  addEventListener("load", schedule);
  schedule();
}

// The overlay belongs to the page, not to the frames inside it.
if (window.top === window && !window.slopLinter) start();
