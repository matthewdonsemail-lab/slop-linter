import { useEffect, useRef, useState } from "react";
import linter from "../../dist/auto.global.js?url";
import { Heading } from "./parts.jsx";

// A made-up startup, sloppy on purpose. The real overlay runs on it, and names these components.

function SloppyHero() {
  return (
    <div className="demo-hero">
      <h4>Unlock the full potential of your workflow</h4>
      <p>It's not just a tool, it's a movement.</p>
      <span className="demo-button">Get started</span>
      <small>No credit card needed</small>
    </div>
  );
}

function FeatureCard({ title, children }) {
  return (
    <div className="demo-card">
      <h5>{title}</h5>
      <p>{children}</p>
    </div>
  );
}

function Pricing() {
  return (
    <div className="demo-price">
      <b>$20 a month</b>
      <span>Billed yearly. Cancel by email.</span>
    </div>
  );
}

export function DemoPage() {
  const [found, setFound] = useState();
  const section = useRef(null);
  // The overlay belongs to this section, so it goes away while you read the others.
  useEffect(() => {
    const seen = new IntersectionObserver(([{ isIntersecting }]) => {
      const overlay = document.querySelector("div[data-slop-linter]");
      if (overlay) overlay.style.display = isIntersecting ? "" : "none";
    });
    seen.observe(section.current);
    return () => seen.disconnect();
  }, []);
  const run = async () => {
    if (!window.slopLinter) {
      await new Promise((resolve, reject) => {
        const script = Object.assign(document.createElement("script"), { src: linter, onload: resolve, onerror: reject });
        document.head.append(script);
      });
    }
    setFound((await window.slopLinter.scan()).length);
    // Its list scrolls by itself, without moving the page.
    document.querySelector("div[data-slop-linter]")?.setAttribute("data-lenis-prevent", "");
    const bar = document.querySelector("div[data-slop-linter]")?.shadowRoot.querySelector(".bar button");
    if (bar?.getAttribute("aria-expanded") === "false" && innerWidth > 900) bar.click();
  };
  return (
    <section ref={section} className="wrap section" aria-labelledby="page">
      <Heading id="page" title="Then run it on a page.">
        This startup is made up. Press the button and the real slop-linter runs right here, the same way it runs on your app.
      </Heading>
      <div className="row demo-controls">
        <button type="button" className="button solid" onClick={run}>
          {found === undefined ? "Run slop-linter here" : "Run it again"}
        </button>
        <p aria-live="polite">
          {found !== undefined && `Found ${found}. The list is in the bottom right corner, and each block has its component’s name.`}
        </p>
      </div>
      <div className="window" data-wipe="">
        <div className="window-bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>localhost:3000</span>
        </div>
        <div className="demo">
          <SloppyHero />
          <div className="demo-cards">
            <FeatureCard title="A real game changer">Teams move faster with a seamless experience from day one.</FeatureCard>
            <FeatureCard title="Exports to CSV">Takes about four seconds for a year of data.</FeatureCard>
            <FeatureCard title="Here's the thing">Your data stays on your own computer.</FeatureCard>
          </div>
          <Pricing />
        </div>
      </div>
    </section>
  );
}
