import { useState } from "react";
import { checkContrast, contrastRatio, fromHex } from "../../src/core/contrast.ts";
import { Heading } from "./parts.jsx";

const PAIRS = [
  ["#6b6b6b", "#101010"],
  ["#ffffff", "#2a8cff"],
  ["#b8b8b8", "#ffffff"],
  ["#ffb84d", "#0c0c0c"],
];

function Picker({ label, value, onChange }) {
  const [typed, setTyped] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setTyped(value);
  }
  const type = (next) => {
    setTyped(next);
    if (/^#[0-9a-f]{6}$/i.test(next)) onChange(next.toLowerCase());
  };
  return (
    <label className="picker">
      {label}
      <span>
        <input type="color" value={value} onChange={(event) => onChange(event.target.value)} aria-label={`${label}, picker`} />
        <input type="text" value={typed} onChange={(event) => type(event.target.value)} maxLength={7} spellCheck={false} />
      </span>
    </label>
  );
}

function Sample({ name, color, background, children }) {
  const ratio = Math.floor(contrastRatio(fromHex(color), fromHex(background)) * 100) / 100;
  return (
    // The point is to show colours that fail, so the linter leaves these alone.
    <div className="sample" style={{ color, background }} data-slop-skip="">
      <span>{name}</span>
      <b>{children}</b>
      <span>
        {color} is {ratio}:1
      </span>
    </div>
  );
}

export function Colours() {
  const [[text, background], setPair] = useState(PAIRS[0]);
  const problem = checkContrast(fromHex(text), fromHex(background));
  return (
    <section className="wrap section" aria-labelledby="colours">
      <Heading id="colours" title="It checks your colours too.">
        AI loves pale grey on white. slop-linter works out what each piece of text really looks like on the page, tells you when
        it’s too faint and gives you the nearest colour that works.
      </Heading>
      <div className="colours" data-wipe="">
        <div className="controls">
          <Picker label="Text" value={text} onChange={(next) => setPair([next, background])} />
          <Picker label="Background" value={background} onChange={(next) => setPair([text, next])} />
          <div className="row">
            {PAIRS.map((pair) => (
              <button
                key={pair.join()}
                type="button"
                className="pair"
                style={{ color: pair[0], background: pair[1] }}
                aria-label={`${pair[0]} on ${pair[1]}`}
                aria-pressed={pair[0] === text && pair[1] === background}
                onClick={() => setPair(pair)}
                data-slop-skip=""
              >
                Aa
              </button>
            ))}
          </div>
          <p aria-live="polite" className={problem ? "verdict bad" : "verdict"}>
            {problem ? (
              <>
                Hard to read. Use <strong>{problem.suggestion}</strong> instead.
              </>
            ) : (
              "Easy to read. Leave it as it is."
            )}
          </p>
          <p className="note">
            Small text needs 4.5:1 and large text needs 3:1, from the{" "}
            <a href="https://www.w3.org/TR/WCAG22/#contrast-minimum">W3C’s guidelines</a>.
          </p>
        </div>
        <div className="samples-pair">
          <Sample name={problem ? "Yours" : "Yours, and it passes"} color={text} background={background}>
            Can you read this?
          </Sample>
          {problem && (
            <Sample name="Fixed" color={problem.suggestion} background={background}>
              Can you read this?
            </Sample>
          )}
        </div>
      </div>
    </section>
  );
}
