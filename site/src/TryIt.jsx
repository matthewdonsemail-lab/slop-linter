import { useMemo, useState } from "react";
import { describe, findSlop } from "../../src/core/findSlop.ts";
import { Heading } from "./parts.jsx";

const SAMPLES = {
  "A launch post": "In today's fast-paced world, shipping matters. It's not just an update, it's a revolution. Our seamless platform lets you unlock the full potential of your team.",
  "An email": "I hope this email finds you well. Here's the thing: we should delve into the numbers. Moreover, I would love to circle back. Let me know if you have any questions.",
  "Plain writing": "Version 2 opens files four times faster. It also fixes the bug that lost your place when you scrolled. It's free, and you can install it today.",
};

/** The copy again with the slop underlined, sitting exactly under the textarea. */
function Marked({ text, slop }) {
  const parts = [];
  let from = 0;
  for (const { start, end } of slop) {
    parts.push(text.slice(from, start), <mark key={start}>{text.slice(start, end)}</mark>);
    from = end;
  }
  return (
    <div className="marked" aria-hidden="true">
      {parts}
      {text.slice(from)}{" "}
    </div>
  );
}

export function TryIt() {
  const [text, setText] = useState(SAMPLES["A launch post"]);
  const slop = useMemo(() => findSlop(text), [text]);
  return (
    // Skipped, so the demo further down marks its own page and not this box.
    <section className="wrap section" data-slop-skip="" aria-labelledby="try">
      <Heading id="try" title="Paste your copy.">
        It checks for 8,920 stock phrases, 17 hooks and the “it’s not X, it’s Y” line. Nothing you type leaves this page.
      </Heading>
      <div className="try" data-wipe="">
        <div>
          <div className="row samples">
            {Object.entries(SAMPLES).map(([name, sample]) => (
              <button key={name} type="button" className="chip" aria-pressed={text === sample} onClick={() => setText(sample)}>
                {name}
              </button>
            ))}
          </div>
          <div className="paper">
            <Marked text={text} slop={slop} />
            <textarea aria-label="Your copy" value={text} spellCheck={false} onChange={(event) => setText(event.target.value)} />
          </div>
        </div>
        <div className="found">
          <h3 aria-live="polite">{slop.length ? `${slop.length} found` : "Nothing found"}</h3>
          {slop.length ? (
            <ul>
              {slop.map((item) => (
                <li key={item.start}>{describe(item)}</li>
              ))}
            </ul>
          ) : (
            <p>{text.trim() ? "This reads like a person wrote it." : "Type something on the left."}</p>
          )}
        </div>
      </div>
    </section>
  );
}
