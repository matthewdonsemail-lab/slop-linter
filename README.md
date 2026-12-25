# slop-linter

Finds AI slop and hard-to-read colours, in your code and on the page you have running.

**[Try it in your browser](https://slop-linter.pages.dev/)**. Built on [Teknium's Slop Sans extension](https://github.com/NousResearch/slop-sans-extension).

![The website’s “How it works” scene: a page is scanned, sloppy lines are marked and listed, each one is fixed, and the pull request passes](https://slop-linter.pages.dev/docs/scroll.gif)

```sh
npm install -D @listeningkit/slop-linter
```

## How it works

**1. Start your app, then run `npx @listeningkit/slop-linter scan`.** It finds your dev server and opens the page in Chrome. The terminal prints each problem, the component that wrote it, and the file and line.

![The terminal after a scan: six findings, each with its component, file and line](https://slop-linter.pages.dev/docs/scan.png)

**2. Look at the page.** Slop gets a red squiggle, and text that's hard to read gets a dotted orange line. Every block with a problem is outlined and labelled with its component. Click the count in the corner for the list, and click a line to jump to it.

![The example app with slop underlined in red, each block outlined and labelled with its React component, and a list of findings with file and line](https://slop-linter.pages.dev/docs/overlay.png)

**3. Fix it and watch the mark go.** It keeps up as the page changes, as you move between pages and as you type. For a colour, it gives you the nearest one that works.

![The colour checker on the website: grey text at 3.57:1, and the same text fixed at 4.55:1](https://slop-linter.pages.dev/docs/colours.png)

**4. Keep it out.** The same rules run in ESLint and oxlint, so your editor marks slop as you write it, and CI can fail the build.

![oxlint printing the same slop, with file, line and column](https://slop-linter.pages.dev/docs/oxlint.png)

### What it looks for

- **8,920 stock phrases**, like "in today's fast-paced world"
- **17 hooks**, like "here's the thing"
- **The "it's not just X, it's Y" frame**, including the clipped "Not a dump. A plan."
- **Text that's too faint** for what's behind it, on a running page

The first three are the rules inside the extension. To see them on your own words, paste some into [the website](https://slop-linter.pages.dev/#try). Nothing you type leaves the page.

![The website with a launch post pasted in, three phrases underlined and listed](https://slop-linter.pages.dev/docs/try.png)

## On the running page

| | |
| --- | --- |
| `slop-linter scan` | Finds your dev server: Next.js, Vite, TanStack Start, Remix, Astro or webpack. If it can't tell which running app is yours, it asks for the address |
| `slop-linter scan localhost:4000` | Uses this address |
| `slop-linter scan --cdp http://127.0.0.1:9222` | Uses a browser you already have open, started with `--remote-debugging-port=9222` |
| `slop-linter scan --json` | Checks one page without a window, prints JSON, and exits 1 if it finds anything |

Any website works. Component names need React, and file and line need a dev build.

To keep it on whenever you develop, import it instead:

```js
if (import.meta.env.DEV) import("@listeningkit/slop-linter/auto"); // Vite
if (process.env.NODE_ENV === "development") import("@listeningkit/slop-linter/auto"); // Next.js, in a client component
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
    npx @listeningkit/slop-linter scan localhost:4173 --json
```

The build fails when it finds something. Use your own server and address.

## ESLint

Add it to the config you have:

```js
// eslint.config.js
import slop from "@listeningkit/slop-linter/eslint";

export default [
  // ...what you already have
  slop.configs.recommended,
];
```

ESLint skips `.jsx`, `.ts` and `.tsx` files until a config names them. Next.js's config already does. If yours doesn't, or you don't have ESLint yet, use oxlint: it reads them all without extra setup.

## oxlint

Run `npm install -D oxlint`, put this in `.oxlintrc.json`, then run `npx oxlint src`:

```json
{
  "jsPlugins": ["@listeningkit/slop-linter/oxlint"],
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
npm run pictures  # retakes the pictures in this file
npm run gif       # records the GIF at the top, and needs ffmpeg
```

The website is on Cloudflare Pages. `npm run site:deploy` updates it, once you've signed in with `npx wrangler login`. The pictures in this file load from there too, so deploy it after you retake them.

`src/core` finds slop in a string. `src/plugin` feeds it code, and `src/live` feeds it the page.

To take newer rules from slop-sans-extension, run `scripts/extractPhrases.py` on its `fonts/SlopSans.woff2`. The matcher was compared with the font itself on 6,237 sentences. They differ only where the font falls short. When the longest phrase runs into a longer word ("as we navigate the|se"), the font marks nothing and slop-linter marks "as we navigate". The font also can't match phrases over 64 characters, and slop-linter can.

To release, change the version in `package.json`, merge it, then publish a GitHub release tagged with that version, like `v0.2.0`. GitHub sends it to npm.

Credits and licences are in [NOTICE.md](NOTICE.md).
