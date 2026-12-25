import { useEffect, useRef } from "react";
import { createHeroScene } from "./heroScene.js";
import { Command, REPO } from "./parts.jsx";

const DOT = 3;
const FPS = 24;

export function Hero() {
  const canvas = useRef(null);
  useEffect(() => {
    const element = canvas.current;
    const ctx = element.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const draw = createHeroScene();
    let frame = 0;
    let last = 0;
    let first;
    const paint = (now) => {
      const [w, h] = [Math.round(element.clientWidth / DOT), Math.round(element.clientHeight / DOT)];
      if (!w || !h) return;
      if (element.width !== w || element.height !== h) Object.assign(element, { width: w, height: h });
      const end = (element.nextElementSibling.offsetTop - 8) / DOT;
      draw(ctx, w, h, (now - (first ??= now)) / 1000, motion.matches, end);
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / FPS - 2) return;
      last = now;
      paint(now);
    };
    const seen = new IntersectionObserver(([{ isIntersecting }]) => {
      cancelAnimationFrame(frame);
      if (!isIntersecting) return;
      if (motion.matches) document.fonts.ready.then(() => paint(0));
      else frame = requestAnimationFrame(tick);
    });
    seen.observe(element);
    const resized = () => motion.matches && paint(0);
    addEventListener("resize", resized);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      removeEventListener("resize", resized);
    };
  }, []);

  return (
    <section className="hero">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="wrap hero-copy">
        <h1>
          Catch AI slop
          <br />
          before you ship it.
        </h1>
        <div>
          <p>
            slop-linter underlines stock AI phrases and hard-to-read colours, in your code and on the page you have running.
          </p>
          <div className="row">
            <Command>npx @listeningkit/slop-linter scan</Command>
            <a className="button outline" href={REPO}>
              See the code
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
