import { Heading } from "./parts.jsx";

const WAYS = [
  {
    title: "On your running app",
    body: "Finds your dev server, opens Chrome and marks the page. It keeps up as you edit, and tells you the file and line.",
    code: `$ npx @listeningkit/slop-linter scan
Scanning http://localhost:5173

  "game changer" is a stock AI phrase.
  Features  src/App.jsx:30

  "Prices go up in March." is hard
  to read: #b8b8b8 on #ffffff is
  1.98:1 and needs 4.5:1.
  Try #767676.
  Features  src/App.jsx:32`,
  },
  {
    title: "In your editor",
    body: "The same phrases as ESLint and oxlint rules, so the squiggle shows up while you type.",
    code: `// eslint.config.js
import slop from "@listeningkit/slop-linter/eslint";

export default [
  // ...what you already have
  slop.configs.recommended,
];`,
  },
  {
    title: "In CI",
    body: "Checks the page without opening a window, prints JSON and fails the build when it finds something.",
    code: `# .github/workflows/ci.yml
- run: npm run build
- run: |
    npm run preview &
    npx wait-on http://localhost:4173
    npx @listeningkit/slop-linter scan \\
      localhost:4173 --json`,
  },
];

export function Ways() {
  return (
    <section className="wrap section" aria-labelledby="ways">
      <Heading id="ways" title="Three ways to run it.">
        Install it with <code>npm install -D @listeningkit/slop-linter</code>. Use one, or all three.
      </Heading>
      <ol className="ways" data-wipe="">
        {WAYS.map(({ title, body, code }) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
            <pre tabIndex={0} data-slop-skip="">
              <code>{code}</code>
            </pre>
          </li>
        ))}
      </ol>
    </section>
  );
}
