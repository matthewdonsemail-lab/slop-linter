import { useState } from "react";

// Sloppy on purpose: this page is what `slop-linter scan` is tested against.

function Card({ title, children }) {
  return (
    <div className="card" style={{ marginTop: 24 }}>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Hero() {
  return (
    <section className="section">
      <div className="wrap">
        <h1>
          In today's <em>fast-paced</em> world, tools matter.
        </h1>
        <p className="lead">It's not just a tool, it's a movement.</p>
      </div>
    </section>
  );
}

function Features() {
  return (
    <Card title="Here's the thing">
      <p>Our platform is a real game changer for busy teams.</p>
      <p>It exports to csv and takes about four seconds.</p>
      <p className="fine-print">Prices go up in March.</p>
    </Card>
  );
}

function More() {
  const [open, setOpen] = useState(false);
  return (
    <Card title="Questions">
      <button className="btn" onClick={() => setOpen(!open)}>
        show more
      </button>
      {open && <p>Let that sink in.</p>}
      <p style={{ display: "none" }}>Moreover, nobody can see this.</p>
      <textarea rows={2} style={{ width: "100%", marginTop: 16 }} placeholder="Say something plain" />
    </Card>
  );
}

export function App() {
  return (
    <>
      <Hero />
      <div className="wrap" style={{ paddingBottom: 120 }}>
        <Features />
        <More />
        <sloppy-badge />
      </div>
    </>
  );
}
