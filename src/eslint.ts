import manifest from "../package.json" with { type: "json" };
import type { ESLint, Linter } from "eslint";
import { recommended, rules } from "./plugin/rules.ts";

const plugin = { meta: { name: "slop", version: manifest.version }, rules } satisfies ESLint.Plugin;

const slop: typeof plugin & { configs: { recommended: Linter.Config } } = {
  ...plugin,
  configs: { recommended: { name: "slop/recommended", plugins: { slop: plugin }, rules: recommended } },
};

export default slop;
