import phraseList from "../../data/phrases.json" with { type: "json" };

export type SlopRule = "no-stock-phrase" | "no-hook-phrase" | "no-contrast-frame";

export interface Slop {
  rule: SlopRule;
  /** The matched words, with whitespace collapsed. */
  text: string;
  /** Offsets into the string passed to `findSlop`. */
  start: number;
  end: number;
}

/** Stands in for a value only known at runtime, like `{name}` in JSX. Counts as a word. */
export const UNKNOWN = "\uE000";

// Everything below follows the order of the font's `calt` feature: hooks first, then contrast
// frames, then the dictionary over whatever is left.

/** Hooks only count when the sentence stops there, so "let that sink in slowly" is fine. */
const HOOKS = [
  "here's the thing",
  "the best part?",
  "the best part",
  "read that again",
  "buckle up",
  "let's dive in",
  "the good news",
  "the bad news",
  "let that sink in",
  "here's the catch",
  "the bottom line",
  "the key takeaway",
  "the takeaway",
  "think again",
  "picture this",
  "imagine this",
  "full stop",
];

const NOT_JUST = [
  ["it's", "it's"],
  ["it is", "it is"],
  ["is", "it is"],
  ["it's", "it is"],
  ["it is", "it's"],
  ["is", "it's"],
].flatMap(([from, to]) => [", ", ". ", " — "].map((stop) => [`${from} not just `, stop + to]));

const FRAMES = [
  ["you don't need more ", ", you need"],
  ["that's where ", " comes into play"],
  ["this is where ", " comes into play"],
  ["where ", " comes into play"],
  ["stop ", ", start"],
  ["stop ", " and start"],
  ["it's not about ", ", it's about"],
  ["it's not about ", ". it's about"],
  ["this isn't ", ", it's"],
  ["it's not ", ", it's"],
  ["it's not ", ". it's"],
];

const LETTER = `[a-z${UNKNOWN}]`;
const GAP = `[a-z${UNKNOWN} '-]`;

/**
 * "Not a scan dump. A plan.": the same frame with the subject and verb cut off. The font doesn't
 * know this one. "Not" has to open the sentence and the second half has to be short, so an ordinary
 * "Not a single test failed. The build was fine on Monday." is left alone.
 */
const CLIPPED = `(?<=(?:^|[.!?:;"'\`>(\\n\\0]) ?)not (?:an?|the|just|another|your) ${GAP}{2,28}?[.,;] (?:just )?(?:an?|the|your) ${GAP}{2,24}(?=[.!"'\`<)]|$)`;

const escape = (text: string) => text.replace(/[.?]/g, "\\$&");
const frame = ([from, to]: string[], min: number, max: number) => `${escape(from)}${GAP}{${min},${max}}?${escape(to)}`;

const OPENERS = new RegExp(
  `(?<!${LETTER})(?:` +
    `(?<hook>${HOOKS.map((hook) => escape(hook) + (hook.endsWith("?") ? "" : `(?! ${LETTER})`)).join("|")})|` +
    [...NOT_JUST.map((pair) => frame(pair, 1, 32)), ...FRAMES.map((pair) => frame(pair, 2, 28))]
      .map((source) => `${source}(?!${LETTER})`)
      .concat(CLIPPED)
      .join("|") +
    `)(?!${LETTER})`,
  "g",
);

const isLetter = (char: string | undefined) => char !== undefined && ((char >= "a" && char <= "z") || char === UNKNOWN);

function wordAt(text: string, start: number): string {
  let end = start;
  while (isLetter(text[end])) end++;
  return text.slice(start, end);
}

/** Phrases by first word, longest first, so the longest match wins. */
const dictionary = new Map<string, string[]>();
for (const phrase of phraseList) {
  const word = wordAt(phrase, 0);
  const sharing = dictionary.get(word);
  if (sharing) sharing.push(phrase);
  else dictionary.set(word, [phrase]);
}
for (const sharing of dictionary.values()) sharing.sort((a, b) => b.length - a.length);

/** Lower case, straight quotes, single spaces. `at[i]` is where character i came from. */
function normalize(source: string): { text: string; at: number[] } {
  let text = "";
  const at: number[] = [];
  for (let i = 0; i < source.length; i++) {
    let char = source[i];
    if (/\s/.test(char)) {
      if (text.endsWith(" ")) continue;
      char = " ";
    } else if (char === "’") char = "'";
    else if (char >= "A" && char <= "Z") char = char.toLowerCase();
    text += char;
    at.push(i);
  }
  return { text, at };
}

export function findSlop(source: string): Slop[] {
  const { text, at } = normalize(source);
  const found: Slop[] = [];
  const add = (rule: SlopRule, start: number, end: number) => {
    const from = at[start];
    const to = at[end - 1] + 1;
    found.push({ rule, text: source.slice(from, to).replace(/\s+/g, " "), start: from, end: to });
  };

  // Blank out what the openers took, so the dictionary can't match across it.
  const left = text.replace(OPENERS, (match, ...rest) => {
    const groups = rest.at(-1) as { hook?: string };
    const start = rest.at(-3) as number;
    add(groups.hook ? "no-hook-phrase" : "no-contrast-frame", start, start + match.length);
    return "\0".repeat(match.length);
  });

  for (let i = 0; i < left.length; i++) {
    if (!isLetter(left[i]) || isLetter(text[i - 1])) continue;
    const phrase = dictionary
      .get(wordAt(left, i))
      ?.find((candidate) => left.startsWith(candidate, i) && !isLetter(text[i + candidate.length]));
    if (!phrase) continue;
    add("no-stock-phrase", i, i + phrase.length);
    i += phrase.length - 1;
  }

  return found.sort((a, b) => a.start - b.start);
}

const MESSAGES: Record<SlopRule, string> = {
  "no-stock-phrase": "is a stock AI phrase",
  "no-hook-phrase": "is a stock AI hook",
  "no-contrast-frame": 'is the "it\'s not X, it\'s Y" frame',
};

export const describe = ({ rule, text }: Pick<Slop, "rule" | "text">) => `"${text}" ${MESSAGES[rule]}.`;
