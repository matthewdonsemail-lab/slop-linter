# slop-linter

Finds AI slop and hard-to-read colours, in your code and on the page you have running.

**[Try it in your browser](https://matthewdonsemail-lab.github.io/slop-linter/)**. Built on [Teknium's Slop Sans extension](https://github.com/NousResearch/slop-sans-extension).

![The example app with slop underlined in red, each block outlined and labelled with its React component, and a list of findings with file and line](docs/overlay.png)

It looks for 8,920 stock phrases ("in today's fast-paced world"), 17 hooks ("here's the thing") and the "it's not just X, it's Y" frame, including the clipped "Not a dump. A plan.". Those rules are the ones inside the extension. On a running page it also finds text that's too faint for its background, and tells you the nearest colour that works.

```sh
npm install -D slop-linter
```

## On the running page

Start your app, then:

```sh
npx slop-linter scan
```

Chrome opens with the slop underlined. Every block that has some is outlined and labelled with the component that wrote it. Click the count in the corner for the list, and click a line to jump to it. It keeps up as the page changes, as you move between pages and as you type. The terminal prints each one with its file and line.

| | |
| --- | --- |
| `slop-linter scan` | Finds your dev server: Next.js, Vite, TanStack Start, Remix, Astro or webpack |
| `slop-linter scan localhost:4000` | Uses this address |
| `slop-linter scan --cdp http://127.0.0.1:9222` | Uses a browser you already have open, started with `--remote-debugging-port=9222` |
| `slop-linter scan --json` | Checks one page without a window, prints JSON, and exits 1 if it finds anything |

Any website works. Component names need React, and file and line need a dev build.

To keep it on whenever you develop, import it instead:

```js
if (import.meta.env.DEV) import("slop-linter/auto"); // Vite
if (process.env.NODE_ENV === "development") import("slop-linter/auto"); // Next.js, in a client component
```

## Colours

`scan` works out what each piece of text looks like on the page, with see-through colours and faded parents mixed in, and compares it with what's behind it. Text needs 4.5:1, or 3:1 when it's at least 24px, or 18.66px and bold. Those are the [W3C's numbers](https://www.w3.org/TR/WCAG22/#contrast-minimum).

```
"Prices go up in March." is hard to read: #b8b8b8 on #ffffff is 1.98:1 and needs 4.5:1. Try #767676.
```

It says nothing when it can't be sure: text over a picture, gradient or running animation, disabled controls, and anything hidden from screen readers.

## CI

```yaml
- run: |
    npm run preview &
    npx wait-on http://localhost:4173
    npx slop-linter scan localhost:4173 --json
```

The build fails when it finds something. Use your own server and address.

## ESLint

```js
// eslint.config.js
import slop from "slop-linter/eslint";

export default [slop.configs.recommended];
```

## oxlint

```json
{
  "jsPlugins": ["slop-linter/oxlint"],
  "rules": {
    "slop/no-stock-phrase": "warn",
    "slop/no-hook-phrase": "warn",
    "slop/no-contrast-frame": "warn"
  }
}
```

Both run the same rules over JSX text, strings and template literals. Copy split by tags, entities, `+` or `{name}` is read as one sentence. Comments, imports, object keys and class names are ignored.

## What it won't do

- **It can't prove AI wrote something.** People use these phrases too.
- **It only knows English phrases.** The colour check works in any language.
- **It doesn't read inside iframes or canvases.** Add `data-slop-skip` to an element to skip it.

## Working on it

```sh
npm install
npm test          # builds, then runs everything, including a real Chrome on example/
npm run example   # the sloppy example app
npm run site:dev  # the website, in site/
```

`src/core` finds slop in a string. `src/plugin` feeds it code, and `src/live` feeds it the page.

To take newer rules from slop-sans-extension, run `scripts/extractPhrases.py` on its `fonts/SlopSans.woff2`. The matcher was compared with the font itself on 6,237 sentences. They differ only where the font falls short. When the longest phrase runs into a longer word ("as we navigate the|se"), the font marks nothing and slop-linter marks "as we navigate". The font also can't match phrases over 64 characters, and slop-linter can.

To release, change the version in `package.json`, merge it, then publish a GitHub release tagged with that version, like `v0.2.0`. GitHub sends it to npm.

Credits and licences are in [NOTICE.md](NOTICE.md).
