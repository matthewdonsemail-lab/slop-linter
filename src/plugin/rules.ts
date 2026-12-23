import type { Rule } from "eslint";
import { describe, findSlop, type Slop, type SlopRule } from "../core/findSlop.ts";
import { copyAt, type Node } from "./copy.ts";

const DOCS: Record<SlopRule, string> = {
  "no-stock-phrase": "Disallow stock AI phrases, like “in today's fast-paced world”",
  "no-hook-phrase": "Disallow stock AI hooks, like “here's the thing”",
  "no-contrast-frame": "Disallow the “it's not just X, it's Y” frame",
};

// All three rules read the same copy, so the first to reach a node does the work.
const found = new WeakMap<Node, Slop[]>();

function slopAt(node: Node, code: string): Slop[] {
  let slop = found.get(node);
  if (!slop) {
    slop = copyAt(node, code).flatMap((copy) =>
      findSlop(copy.text).map((s) => ({ ...s, start: copy.from[s.start], end: copy.to[s.end - 1] })),
    );
    found.set(node, slop);
  }
  return slop;
}

function createRule(name: SlopRule): Rule.RuleModule {
  return {
    meta: { type: "suggestion", docs: { description: DOCS[name], recommended: true }, schema: [] },
    create(context) {
      const { sourceCode } = context;
      const check = (node: unknown) => {
        for (const slop of slopAt(node as Node, sourceCode.text)) {
          if (slop.rule !== name) continue;
          const loc = { start: sourceCode.getLocFromIndex(slop.start), end: sourceCode.getLocFromIndex(slop.end) };
          context.report({ loc, message: describe(slop) });
        }
      };
      return { JSXElement: check, JSXFragment: check, Literal: check, TemplateLiteral: check, BinaryExpression: check };
    },
  };
}

export const rules = {
  "no-stock-phrase": createRule("no-stock-phrase"),
  "no-hook-phrase": createRule("no-hook-phrase"),
  "no-contrast-frame": createRule("no-contrast-frame"),
} satisfies Record<SlopRule, Rule.RuleModule>;

export const recommended = {
  "slop/no-stock-phrase": "warn",
  "slop/no-hook-phrase": "warn",
  "slop/no-contrast-frame": "warn",
} as const;
