import assert from "node:assert/strict";
import { test } from "node:test";
import { checkContrast, contrastRatio, describeContrast, fromHex, neededFor, over, suggest, toHex } from "../src/core/contrast.ts";

const ratio = (a: string, b: string) => contrastRatio(fromHex(a), fromHex(b));

test("matches the W3C's formula", () => {
  assert.equal(ratio("#000", "#fff"), 21);
  assert.equal(ratio("#fff", "#fff"), 1);
  // The well-known pair either side of the line.
  assert.ok(ratio("#767676", "#fff") >= 4.5);
  assert.ok(ratio("#777777", "#fff") < 4.5);
});

test("never rounds a failure up to a pass", () => {
  assert.equal(checkContrast(fromHex("#777777"), fromHex("#ffffff"))?.ratio, 4.47);
  assert.equal(checkContrast(fromHex("#767676"), fromHex("#ffffff")), undefined);
});

test("mixes see-through colours with what is behind them", () => {
  assert.equal(toHex(over([0, 0, 0, 0.5], fromHex("#ffffff"))), "#808080");
  assert.deepEqual(over([255, 0, 0, 0], [0, 0, 0, 0]), [0, 0, 0, 0]);
});

test("every suggestion passes, on every background", () => {
  const grid = [0, 51, 102, 128, 153, 204, 255];
  for (const r of grid)
    for (const g of grid)
      for (const b of grid)
        for (const color of ["#777777", "#2a8cff", "#ff8a3d", "#000000", "#ffffff"]) {
          const background = [r, g, b, 1] as const;
          const better = suggest(fromHex(color), background, 4.5);
          assert.ok(contrastRatio(fromHex(better), background) >= 4.5, `${better} on ${toHex(background)}`);
        }
});

test("large text needs less", () => {
  assert.equal(neededFor(16, 400), 4.5);
  assert.equal(neededFor(18.66, 700), 3);
  assert.equal(neededFor(18.66, 400), 4.5);
  assert.equal(neededFor(24, 400), 3);
});

test("says what to change", () => {
  const contrast = checkContrast(fromHex("#b8b8b8"), fromHex("#ffffff"))!;
  assert.equal(
    describeContrast("Prices go up", contrast),
    '"Prices go up" is hard to read: #b8b8b8 on #ffffff is 1.98:1 and needs 4.5:1. Try #767676.',
  );
});
