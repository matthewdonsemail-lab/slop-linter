import type { Contrast } from "../core/contrast.ts";
import { findSlop, type SlopRule } from "../core/findSlop.ts";
import { createColorReader } from "./readColors.ts";

export type LiveRule = SlopRule | "no-faint-text";

export interface PageSlop {
  rule: LiveRule;
  /** The words it was found on. */
  text: string;
  /** Set when the rule is `no-faint-text`. */
  contrast?: Contrast;
  /** The element the copy was read from: the block around it, or the field it sits in. */
  element: Element;
  /** The words on the page. Empty for form fields, which have no text nodes to point at. */
  range?: Range;
}

/** Editors, terminals and maths draw text on their own grid. Same list as slop-sans-extension. */
const SKIP =
  "script, style, noscript, template, svg, canvas, iframe, .katex, .MathJax, mjx-container, .monaco-editor, .ace_editor, .xterm, " +
  "[data-slop-skip], [data-slop-linter], nextjs-portal, vite-error-overlay";

const FIELDS = "textarea, input:is(:not([type]), [type=text], [type=search], [type=email], [type=url], [type=submit], [type=button])";

/** Closed shadow roots, which `element.shadowRoot` hides. */
const closedRoots = new WeakMap<Element, ShadowRoot>();

/** Only sees roots attached after it runs, so it has to be installed before the page's own code. */
export function watchShadowRoots(onAttach: () => void) {
  const { attachShadow } = Element.prototype;
  Element.prototype.attachShadow = function (init) {
    const root = attachShadow.call(this, init);
    if (init.mode === "closed") closedRoots.set(this, root);
    onAttach();
    return root;
  };
}

/** Enough of a long sentence to know it by. */
const brief = (text: string) => {
  const words = text.trim().replace(/\s+/g, " ");
  return words.length > 60 ? `${words.slice(0, 60).trimEnd()}…` : words;
};

interface Stretch {
  text: string;
  block: Element;
  /** Text nodes in this stretch and where each one starts in `text`. */
  nodes: { node: Text; start: number }[];
}

/** Everything readable on the page, plus the shadow roots found on the way. */
export function scanPage(): { slop: PageSlop[]; roots: ShadowRoot[] } {
  const slop: PageSlop[] = [];
  const roots: ShadowRoot[] = [];
  const fields: HTMLInputElement[] = [];
  let stretch: Stretch | undefined;
  const colors = createColorReader();
  /** Text nodes by the element that colours them, so one faint paragraph is one finding. */
  const texts = new Map<Element, Text[]>();

  const flush = () => {
    if (!stretch) return;
    const { text, nodes, block } = stretch;
    stretch = undefined;
    for (const found of findSlop(text)) {
      const range = document.createRange();
      const first = nodes.findLast(({ start }) => start <= found.start)!;
      const last = nodes.findLast(({ start }) => start < found.end)!;
      range.setStart(first.node, found.start - first.start);
      range.setEnd(last.node, Math.min(found.end - last.start, last.node.length));
      slop.push({ rule: found.rule, text: found.text, element: block, range });
    }
  };

  const visit = (parent: Element | ShadowRoot, block: Element) => {
    for (const node of parent.childNodes) {
      if (node instanceof Text) {
        stretch ??= { text: "", block, nodes: [] };
        stretch.nodes.push({ node, start: stretch.text.length });
        stretch.text += node.data;
        const colored = parent instanceof ShadowRoot ? parent.host : parent;
        if (node.data.trim()) texts.set(colored, [...(texts.get(colored) ?? []), node]);
      } else if (node instanceof Element) {
        if (node instanceof HTMLBRElement) {
          if (stretch) stretch.text += " ";
          continue;
        }
        if (node.matches(SKIP)) {
          flush();
          continue;
        }
        const { display } = getComputedStyle(node);
        if (display === "none") continue;
        // Copy reads straight through <b> and <a>, and stops at anything with its own box.
        const inline = display === "inline" || display === "contents";
        if (!inline) flush();
        visitElement(node, inline ? block : node);
        if (!inline) flush();
      }
    }
  };

  const visitElement = (element: Element, block: Element) => {
    if (element.matches(FIELDS)) {
      const { value, placeholder } = element as HTMLInputElement;
      for (const { rule, text } of findSlop(value || placeholder)) slop.push({ rule, text, element });
      if (value || placeholder) fields.push(element as HTMLInputElement);
      return;
    }
    const root = element.shadowRoot ?? closedRoots.get(element);
    if (root) {
      roots.push(root);
      flush();
      visit(root, element);
      flush();
    }
    visit(element, block);
  };

  if (document.body) visitElement(document.body, document.body);
  flush();

  const everywhere = [document, ...roots];
  for (const [element, nodes] of texts) {
    const range = document.createRange();
    range.setStartBefore(nodes[0]);
    range.setEndAfter(nodes.at(-1)!);
    const contrast = colors.check(element, range.getBoundingClientRect(), everywhere);
    if (contrast) slop.push({ rule: "no-faint-text", text: brief(nodes.map((n) => n.data).join(" ")), contrast, element, range });
  }
  for (const field of fields) {
    const contrast = colors.check(field, field.getBoundingClientRect(), everywhere, field.value ? undefined : "::placeholder");
    if (contrast) slop.push({ rule: "no-faint-text", text: brief(field.value || field.placeholder), contrast, element: field });
  }
  return { slop, roots };
}
