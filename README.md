# slop-linter

Finds AI slop in your copy, in your code and on the page you have running.

![The example app with slop underlined in red, each block outlined and labelled with its React component, and a list of findings with file and line](docs/overlay.png)

It looks for 8,920 stock phrases ("in today's fast-paced world"), 17 hooks ("here's the thing") and the "it's not just X, it's Y" frame, including the clipped "Not a dump. A plan.". The rules are the ones inside [slop-sans-extension](https://github.com/NousResearch/slop-sans-extension).

It isn't on npm yet, so install it from GitHub:

```sh
npm install -D github:matthewdonsemail-lab/slop-linter
```

## On the running page

Start your app, then:

```sh
npx slop-linter scan
```

Chrome opens with the slop underlined. Every block that has some is outlined and labelled with the component that wrote it. Click the blue button for the list, and click a line to jump to it. It keeps up as the page changes, as you move between pages and as you type. The terminal prints each one with its file and line.

| | |
| --- | --- |
| `slop-linter scan` | Finds your dev server: Next.js, Vite, TanStack Start, Remix, Astro or webpack |
| `slop-linter scan localhost:4000` | Uses this address |
| `slop-linter scan --cdp http://127.0.0.1:9222` | Uses a browser you already have open, started with `--remote-debugging-port=9222` |
| `slop-linter scan --json` | Checks one page without a window, prints JSON, and exits 1 if there is slop |

Any website works. Component names need React, and file and line need a dev build.

To keep it on whenever you develop, import it instead:

```js
if (import.meta.env.DEV) import("slop-linter/auto"); // Vite
if (process.env.NODE_ENV === "development") import("slop-linter/auto"); // Next.js, in a client component
```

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
- **It only knows English.**
- **It doesn't read inside iframes or canvases.** Add `data-slop-skip` to an element to skip it.

## Working on it

```sh
npm install
npm test          # builds, then runs everything, including a real Chrome on example/
npm run example   # the sloppy example app
```

`src/core` finds slop in a string. `src/plugin` feeds it code, and `src/live` feeds it the page.

To take newer rules from slop-sans-extension, run `scripts/extractPhrases.py` on its `fonts/SlopSans.woff2`. The matcher was compared with the font itself on 6,237 sentences. They differ only where the font falls short. When the longest phrase runs into a longer word ("as we navigate the|se"), the font marks nothing and slop-linter marks "as we navigate". The font also can't match phrases over 64 characters, and slop-linter can.

Credits and licences are in [NOTICE.md](NOTICE.md).
