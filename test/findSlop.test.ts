import assert from "node:assert/strict";
import { test } from "node:test";
import { findSlop, UNKNOWN } from "../src/core/findSlop.ts";

/** Brackets mark exactly what should be found. */
function check(marked: string) {
  const source = marked.replace(/[[\]]/g, "");
  let actual = "";
  let last = 0;
  for (const { start, end } of findSlop(source)) {
    actual += `${source.slice(last, start)}[${source.slice(start, end)}]`;
    last = end;
  }
  assert.equal(actual + source.slice(last), marked);
}

test("stock phrases, longest first, whole words only", () => {
  check("[In today's fast-paced world], we ship.");
  check("[IN TODAY’S FAST-PACED WORLD], we ship.");
  check("It is a real [game changer].");
  check("This game changes every week.");
  check("[As we navigate] these uncertain times");
  check("We shipped it on Tuesday and two people noticed.");
});

test("phrases match across line breaks and non-breaking spaces", () => {
  check("a real [game\n    changer]");
  check("a real [game\u00a0changer]");
});

test("hooks count only when the sentence stops there", () => {
  check("[Let that sink in].");
  check("Let that sink in slowly until the sponge is wet.");
  check("Let that sink into the sand.");
  check("[Here's the thing]: nobody asked.");
  check("[The best part?] It's free.");
});

test("contrast frames", () => {
  check("[It's not just a tool, it's] a movement.");
  check("[It’s not just software — it’s] a revolution.");
  check("[Stop guessing, start] shipping.");
  check("It's not just me, is it?");
  check(`[It's not just ${UNKNOWN}, it's] a movement.`);
});

test("the clipped contrast frame", () => {
  check("[Not a scan dump. A plan].");
  check("title: '[Not a breach search. A plan].'");
  check("We tried it. [Not a tool, a teammate].");
  check("It is not a plan. A plan has dates.");
  check("Not a single test failed. The build that broke on Monday was a different one entirely.");
  check("Not now. A colleague is asking.");
});

test("names its rule", () => {
  const rules = findSlop("Let that sink in. It's not about speed, it's about trust. Moreover, no.").map((s) => s.rule);
  assert.deepEqual(rules, ["no-hook-phrase", "no-contrast-frame", "no-stock-phrase"]);
});
