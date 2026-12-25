import { useEffect, useRef, useState } from "react";
import { checkContrast, fromHex } from "../../src/core/contrast.ts";
import { findSlop } from "../../src/core/findSlop.ts";
import { goTo } from "./scroll.js";

const FAINT = "#c4c4cc";
const { ratio, suggestion } = checkContrast(fromHex(FAINT), fromHex("#ffffff"));

const STEPS = [
  ["Scan your app", "Run one command. It finds your dev server and opens the page in Chrome."],
  ["See what’s wrong", "Slop is marked in red and faint text in orange, with the file and line."],
  ["Fix it", "Rewrite the line and its mark goes. For a colour, it gives you one that works."],
  ["Keep it out", "The same rules run in your editor and in CI, so a sloppy line fails the build."],
];

// The made-up page. What gets marked is whatever the real linter finds in it.
const LINES = [
  { as: "title", component: "Hero", file: "src/Hero.jsx:12", old: "Unlock the full potential of data", fixed: "Turn a spreadsheet into charts" },
  { as: "lead", component: "Hero", file: "src/Hero.jsx:15", old: "It's not just a dashboard, it's a movement.", fixed: "Upload a CSV and get twelve charts back." },
  { as: "text", component: "Speed", file: "src/Speed.jsx:8", old: "Our platform is a real game changer for busy teams.", fixed: "A year of sales takes about four seconds." },
  { as: "small", component: "Pricing", file: "src/Pricing.jsx:21", old: "Billed yearly. Cancel by email.", fixed: "Billed yearly. Cancel by email.", faint: true },
].map((line) => ({ ...line, slop: line.faint ? [{ start: 0, end: line.old.length }] : findSlop(line.old) }));

const CHECKS = [
  ["Types", "Passed"],
  ["Build", "Passed"],
  ["slop-linter", "0 found"],
];

const clamp = (n) => Math.min(1, Math.max(0, n));
/** How far through [from, to] the scene is, eased at both ends. */
const part = (at, from, to) => {
  const k = clamp((at - from) / (to - from));
  return k * k * (3 - 2 * k);
};

function Marks({ text, slop }) {
  let from = 0;
  const parts = slop.map(({ start, end }) => {
    const before = text.slice(from, start);
    from = end;
    return [before, <u key={start}>{text.slice(start, end)}</u>];
  });
  return [...parts, text.slice(from)];
}

/** Sets the whole scene from one number: 0 to 4, a step at a time. Scrolling back plays it in reverse. */
function paint(scene, at) {
  const { stage, line, count } = scene;
  const scan = part(at, 0.1, 0.95);
  line.style.transform = `translateY(${scan * stage.clientHeight}px)`;
  line.style.visibility = scan > 0 && scan < 1 ? "visible" : "hidden";

  let left = LINES.length;
  let gone = 0;
  LINES.forEach((_, n) => {
    const [old, marks, fixed, bar, box] = scene.lines[n];
    const marked = part(at, 0.3 + n * 0.17, 0.46 + n * 0.17);
    const boxed = part(at, 1.05 + n * 0.14, 1.25 + n * 0.14);
    const swap = part(at, 2.05 + n * 0.2, 2.3 + n * 0.2);
    // A bar crosses the line. The old words are still there ahead of it, and the new ones follow it.
    const front = swap * 118;
    const back = front - 18;
    old.style.clipPath = `inset(-20% 0 -20% ${front}%)`;
    marks.style.clipPath = `inset(-20% ${100 - marked * 100}% -30% ${front}%)`;
    fixed.style.clipPath = `inset(-20% ${100 - Math.max(0, back)}% -20% 0)`;
    bar.style.clipPath = `inset(0 ${Math.max(0, 100 - front)}% 0 ${Math.max(0, back)}%)`;
    box.style.clipPath = `inset(-2rem ${100 - boxed * 101}% -2px ${swap ? front : -1}%)`;
    box.style.visibility = boxed && swap < 1 ? "visible" : "hidden";
    gone += swap;
    if (swap === 1) left--;
  });
  const checks = part(at, 2.95, 3.15);
  // Like the real overlay, the count is at the bottom and the list above it gets shorter with each fix.
  const list = scene.list.offsetHeight;
  scene.list.style.visibility = left ? "visible" : "hidden";
  const shorter = (gone / LINES.length) * list * (1 - checks);
  scene.panel.style.clipPath = `inset(calc(${100 - part(at, 1, 1.45) * 100}% + ${shorter}px) 0 0 0)`;
  scene.checks.style.clipPath = `inset(${100 - checks * 100}% 0 0 0)`;
  scene.rows.forEach((row, n) => {
    row.style.clipPath = `inset(0 0 0 ${100 - part(at, 3.15 + n * 0.17, 3.35 + n * 0.17) * 100}%)`;
  });
  const words = left ? `${left} to fix` : "Nothing left to fix";
  if (count.textContent !== words) count.textContent = words;
}

export function Story() {
  const section = useRef(null);
  const scene = useRef({ lines: LINES.map(() => []), rows: [], bars: [] }).current;
  const [step, setStep] = useState(0);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const draw = () => {
      frame = 0;
      if (motion.matches) return paint(scene, 1.95);
      const { top, height } = section.current.getBoundingClientRect();
      const at = clamp(-top / (height - innerHeight)) * STEPS.length;
      paint(scene, at);
      setStep(Math.min(STEPS.length - 1, Math.floor(at)));
      scene.bars.forEach((bar, n) => (bar.style.transform = `scaleX(${clamp(at - n)})`));
    };
    const later = () => (frame ||= requestAnimationFrame(draw));
    draw();
    addEventListener("scroll", later, { passive: true });
    addEventListener("resize", later);
    motion.addEventListener("change", later);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", later);
      removeEventListener("resize", later);
      motion.removeEventListener("change", later);
    };
  }, [scene]);

  const jump = (index) => {
    const { top, height } = section.current.getBoundingClientRect();
    goTo(top + scrollY + ((index + 0.93) / STEPS.length) * (height - innerHeight));
  };

  return (
    <section className="story" id="how" ref={section} aria-labelledby="how-title">
      <div className="story-stage">
        <div className="wrap story-grid">
          <div>
            <h2 id="how-title">How it works.</h2>
            <ol className="story-steps">
              {STEPS.map(([title, body], index) => (
                <li key={title} className={index === step ? "is-on" : undefined}>
                  <button type="button" aria-current={index === step ? "step" : undefined} onClick={() => jump(index)}>
                    <span>{index + 1}</span>
                    {title}
                  </button>
                  <div className="story-more">
                    <p>{body}</p>
                  </div>
                  <i ref={(bar) => void (bar && (scene.bars[index] = bar))} />
                </li>
              ))}
            </ol>
          </div>
          {/* Sloppy on purpose, so the linter skips it. The steps say the same thing in words. */}
          <div className="story-scene" aria-hidden="true" data-slop-skip="">
            <div className="window">
              <div className="window-bar">
                <i />
                <i />
                <i />
                <span>localhost:3000</span>
              </div>
              <div className="story-page" ref={(stage) => void (scene.stage = stage)}>
                {LINES.map(({ as, component, old, fixed, faint, slop }, n) => {
                  const keep = (at) => (element) => void (element && (scene.lines[n][at] = element));
                  return (
                    <div key={old} className={`story-line is-${as}${faint ? " is-faint" : ""}`}>
                      <span ref={keep(0)} style={faint && { color: FAINT }}>
                        {old}
                      </span>
                      <span ref={keep(2)} style={faint && { color: suggestion }}>
                        {fixed}
                      </span>
                      <span ref={keep(1)} className="story-marks">
                        <Marks text={old} slop={slop} />
                      </span>
                      <i ref={keep(3)} className="story-bar" />
                      <i ref={keep(4)} className="story-box">
                        <b>{component}</b>
                      </i>
                    </div>
                  );
                })}
                <i className="story-scan" ref={(line) => void (scene.line = line)} />
              </div>
            </div>
            <div className="story-panel" ref={(panel) => void (scene.panel = panel)}>
              <div>
                <ul ref={(list) => void (scene.list = list)}>
                  {LINES.map(({ old, file, faint, slop }) => (
                    <li key={old} className={faint ? "is-faint" : undefined}>
                      <span>{faint ? `${FAINT} is ${ratio}:1` : `“${old.slice(slop[0].start, slop[0].end)}”`}</span>
                      <span>{faint ? `Try ${suggestion}` : file}</span>
                    </li>
                  ))}
                </ul>
                <b ref={(count) => void (scene.count = count)}>{LINES.length} to fix</b>
              </div>
              <div className="story-checks" ref={(checks) => void (scene.checks = checks)}>
                <ul>
                  {CHECKS.map(([name, result], n) => (
                    <li key={name}>
                      <span>{name}</span>
                      <span ref={(row) => void (row && (scene.rows[n] = row))}>{result}</span>
                    </li>
                  ))}
                </ul>
                <b>Pull request</b>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
