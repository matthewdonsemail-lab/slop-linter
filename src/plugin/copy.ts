import { UNKNOWN } from "../core/findSlop.ts";

/** An ESTree or JSX node, as ESLint and oxlint both hand them over. */
export interface Node {
  type: string;
  range: [number, number];
  parent?: Node;
  [key: string]: any;
}

/** Copy pulled out of the code, with the source range each character came from. */
export class Copy {
  text = "";
  from: number[] = [];
  to: number[] = [];

  add(char: string, from: number, to: number) {
    // Astral characters are two units long; both point at the same place.
    for (const unit of char.split("")) {
      this.text += unit;
      this.from.push(from);
      this.to.push(to);
    }
  }
}

/** Tags that sit inside a sentence, so the copy reads straight through them. */
const INLINE = new Set("a abbr b bdi bdo cite code data del dfn em i ins kbd mark q s samp small span strong sub sup time u var".split(" "));

const ENTITIES: Record<string, string> = {
  amp: "&", apos: "'", quot: '"', lt: "<", gt: ">", nbsp: " ",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…",
};

const isElement = (node: Node | undefined) => node?.type === "JSXElement" || node?.type === "JSXFragment";
const isInline = (node: Node) => node.type === "JSXFragment" || INLINE.has(node.openingElement.name.name);
const isConcat = (node: Node | undefined) => node?.type === "BinaryExpression" && node.operator === "+";
const isString = (node: Node) => node.type === "Literal" && typeof node.value === "string";

function addMarkup(copy: Copy, raw: string, base: number) {
  for (const match of raw.matchAll(/&(?:#x([\da-f]+)|#(\d+)|(\w+));|[\s\S]/giu)) {
    const [all, hex, decimal, name] = match;
    const code = hex ? parseInt(hex, 16) : decimal ? Number(decimal) : undefined;
    const char = code !== undefined && code <= 0x10ffff ? String.fromCodePoint(code) : name ? (ENTITIES[name] ?? "&") : all;
    copy.add(char, base + match.index, base + match.index + all.length);
  }
}

function addEscaped(copy: Copy, raw: string, base: number) {
  for (const match of raw.matchAll(/\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2})|(\r\n|[\s\S]))|[\s\S]/giu)) {
    const [all, point, unit, byte, simple] = match;
    const code = point ?? unit ?? byte;
    let char = all;
    if (code) char = String.fromCodePoint(parseInt(code, 16));
    else if (simple) char = /[\r\n]/.test(simple) ? "" : /[nrtvf]/.test(simple) ? " " : simple;
    copy.add(char, base + match.index, base + match.index + all.length);
  }
}

function addExpression(copy: Copy, node: Node, code: string) {
  const [start, end] = node.range;
  if (isString(node)) {
    addEscaped(copy, code.slice(start + 1, end - 1), start + 1);
  } else if (node.type === "TemplateLiteral") {
    node.quasis.forEach((quasi: Node, i: number) => {
      // Some parsers count the ` and ${ around a quasi as part of it, some don't.
      const slice = code.slice(...quasi.range);
      const bare = slice.replaceAll("\r\n", "\n").length === quasi.value.raw.length;
      const open = bare ? 0 : 1;
      const close = bare ? 0 : i === node.quasis.length - 1 ? 1 : 2;
      addEscaped(copy, slice.slice(open, slice.length - close), quasi.range[0] + open);
      if (node.expressions[i]) addExpression(copy, node.expressions[i], code);
    });
  } else if (isConcat(node)) {
    addExpression(copy, node.left, code);
    addExpression(copy, node.right, code);
  } else {
    copy.add(UNKNOWN, start, end);
  }
}

/** The copy an element shows, split wherever a block element interrupts it. */
function elementCopy(element: Node, code: string): Copy[] {
  const all = [new Copy()];
  const visit = (children: Node[]) => {
    for (const child of children) {
      const copy = all[all.length - 1];
      if (child.type === "JSXText") addMarkup(copy, code.slice(...child.range), child.range[0]);
      else if (child.type === "JSXExpressionContainer") {
        if (child.expression.type !== "JSXEmptyExpression") addExpression(copy, child.expression, code);
      } else if (isElement(child) && isInline(child)) visit(child.children);
      else if (child.openingElement?.name.name === "br") copy.add(" ", ...child.range);
      else all.push(new Copy());
    }
  };
  visit(element.children);
  return all;
}

/** Strings that name things rather than say things. */
const NAMING_ATTRIBUTES = new Set(["className", "class", "id", "key", "href", "src"]);

function isNaming(node: Node): boolean {
  const parent = node.parent!;
  switch (parent.type) {
    case "ImportDeclaration":
    case "ImportExpression":
    case "ImportAttribute":
    case "ExportNamedDeclaration":
    case "ExportAllDeclaration":
    case "TSLiteralType":
      return true;
    case "Property":
    case "PropertyDefinition":
    case "MethodDefinition":
      return parent.key === node;
    case "MemberExpression":
      return parent.property === node;
    case "JSXExpressionContainer":
      return isNaming(parent);
    case "JSXAttribute":
      return NAMING_ATTRIBUTES.has(parent.name.name);
    default:
      return false;
  }
}

/** Every stretch of copy that starts at this node. Nodes inside a larger stretch return none. */
export function copyAt(node: Node, code: string): Copy[] {
  const parent = node.parent;
  if (isElement(node)) return isElement(parent) && isInline(node) ? [] : elementCopy(node, code);

  if (isConcat(parent) || parent?.type === "TemplateLiteral") return [];
  if (parent?.type === "JSXExpressionContainer" && isElement(parent.parent)) return [];
  if (!(isString(node) || node.type === "TemplateLiteral" || isConcat(node)) || isNaming(node)) return [];

  const copy = new Copy();
  if (parent?.type === "JSXAttribute") addMarkup(copy, code.slice(node.range[0] + 1, node.range[1] - 1), node.range[0] + 1);
  else addExpression(copy, node, code);
  return [copy];
}
