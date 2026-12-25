import { useState } from "react";

export const REPO = "https://github.com/matthewdonsemail-lab/slop-linter";
export const ORIGINAL = "https://github.com/NousResearch/slop-sans-extension";

export function Command({ children }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(setCopied, 1600, false);
  };
  return (
    <button type="button" className="button solid command" onClick={copy}>
      <code>{children}</code>
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function Heading({ id, title, children }) {
  return (
    <header className="heading">
      <h2 id={id}>{title}</h2>
      <p>{children}</p>
    </header>
  );
}
