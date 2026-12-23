import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import * as typescript from "@typescript-eslint/parser";
import { ESLint, type Linter } from "eslint";
import slop from "../src/eslint.ts";
import { recommended } from "../src/plugin/rules.ts";

const root = join(import.meta.dirname, "..");
const page = join(root, "test/fixtures/page.jsx");

/** line:column of each finding, its rule, and what it quotes. */
const EXPECTED = [
  `4:23 no-contrast-frame "It\\'s not just a tool, it\\'s"`,
  `5:22 no-stock-phrase "In today's " + "fast-paced world"`,
  `6:33 no-contrast-frame "It's not just a \${noun}, it's"`,
  `6:72 no-stock-phrase "unlock the full potential"`,
  `14:20 no-stock-phrase "game</em>{" "} changer"`,
  `17:10 no-contrast-frame "It&apos;s not just {name}, it&rsquo;s"`,
  `18:10 no-hook-phrase "Here&#39;s the thing"`,
  `19:17 no-stock-phrase "A rich tapestry of cultures"`,
  `25:33 no-stock-phrase "Moreover"`,
];

const code = await readFile(page, "utf8");
const lines = code.split("\n");

/** Reads the finding back out of the source, so a wrong range shows up as wrong words. */
function quote(line: number, column: number, endLine: number, endColumn: number) {
  const at = (l: number, c: number) => lines.slice(0, l - 1).join("\n").length + (l > 1 ? 1 : 0) + c - 1;
  return `"${code.slice(at(line, column), at(endLine, endColumn)).replace(/\s+/g, " ")}"`;
}

for (const [name, parser] of [["espree", undefined], ["typescript-eslint", typescript]] as const) {
  test(`eslint with ${name}`, async () => {
    const languageOptions: Linter.LanguageOptions = { parserOptions: { ecmaFeatures: { jsx: true } } };
    if (parser) languageOptions.parser = parser as Linter.Parser;
    const eslint = new ESLint({
      cwd: root,
      overrideConfigFile: true,
      overrideConfig: [slop.configs.recommended, { files: ["**/*.jsx"], languageOptions }],
    });
    const [{ messages }] = await eslint.lintFiles(page);
    assert.deepEqual(
      messages.map((m) => `${m.line}:${m.column} ${m.ruleId?.replace("slop/", "")} ${quote(m.line, m.column, m.endLine!, m.endColumn!)}`),
      EXPECTED,
    );
  });
}

test("oxlint finds the same slop", async () => {
  const dir = await mkdtemp(join(tmpdir(), "slop-linter-"));
  try {
    const config = join(dir, "oxlintrc.json");
    const jsPlugins = [join(root, "src/oxlint.ts")];
    await writeFile(config, JSON.stringify({ jsPlugins, categories: { correctness: "off" }, rules: recommended }));
    const bin = join(root, "node_modules/oxlint/bin/oxlint");
    const { stdout } = await promisify(execFile)(process.execPath, [bin, "-c", config, "-f", "json", page]);
    const found = JSON.parse(stdout).diagnostics.map((d: any) => {
      const { line, column, offset, length } = d.labels[0].span;
      const words = Buffer.from(code).subarray(offset, offset + length).toString().replace(/\s+/g, " ");
      return { offset, text: `${line}:${column} ${d.code.match(/\((.+)\)/)[1]} "${words}"` };
    });
    assert.deepEqual(found.sort((a: any, b: any) => a.offset - b.offset).map((f: any) => f.text), EXPECTED);
  } finally {
    await rm(dir, { recursive: true });
  }
});
