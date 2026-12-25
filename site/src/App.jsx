import { useEffect } from "react";
import { Colours } from "./Colours.jsx";
import { DemoPage } from "./DemoPage.jsx";
import { Hero } from "./Hero.jsx";
import { Command, Heading, ORIGINAL, REPO } from "./parts.jsx";
import { startScroll } from "./scroll.js";
import { Story } from "./Story.jsx";
import { TryIt } from "./TryIt.jsx";
import { Ways } from "./Ways.jsx";

function Header() {
  return (
    <nav className="top" aria-label="Main">
      <a className="wordmark" href="#top">
        slop-linter
      </a>
      <span>
        <a href="#how">How it works</a>
        <a href="#try">Try it</a>
        <a href="#colours">Colours</a>
        <a href="#credit">Credit</a>
      </span>
      <a href={REPO}>GitHub</a>
    </nav>
  );
}

function Credit() {
  return (
    <section className="wrap section" aria-labelledby="credit">
      <Heading id="credit" title="Built on Teknium’s extension.">
        The phrase list comes from <a href={ORIGINAL}>Slop Sans Everywhere</a>, a browser extension by{" "}
        <a href="https://x.com/Teknium">Teknium</a> at Nous Research. It uses <a href="https://github.com/context-dot-dev/slopsans">Slop Sans</a>, a
        font by Context.dev that draws a squiggle under stock phrases by itself.
      </Heading>
      <div className="versus" data-wipe="">
        <div>
          <h3>The extension</h3>
          <p>For reading other people’s pages.</p>
          <ul>
            <li>Shows every site you visit in the Slop Sans font</li>
            <li>Works in Google Docs and as you type</li>
            <li>Runs in Chrome and Firefox</li>
          </ul>
          <a className="button outline" href={ORIGINAL}>
            Get the extension
          </a>
        </div>
        <div className="ours">
          <h3>slop-linter</h3>
          <p>For fixing your own.</p>
          <ul>
            <li>Uses the same phrases, and gives you the file and line</li>
            <li>Finds text that’s too faint, and a colour that fixes it</li>
            <li>Runs in your editor, your terminal and CI</li>
          </ul>
          <a className="button solid" href={REPO}>
            See the code
          </a>
        </div>
      </div>
      <p className="note">
        The overlay follows the design of <a href="https://github.com/aidenybai/react-scan">React Scan</a> by Aiden Bai and Million.
      </p>
    </section>
  );
}

function Limits() {
  return (
    <section className="wrap section" aria-labelledby="limits">
      <Heading id="limits" title="What it can’t do.">
        A linter points at things. You still decide.
      </Heading>
      <dl className="limits" data-wipe="">
        <div>
          <dt>Prove AI wrote something</dt>
          <dd>People use these phrases too. Treat a squiggle as a line worth another look.</dd>
        </div>
        <div>
          <dt>Judge text over a picture</dt>
          <dd>When there’s an image, gradient or animation behind the words, it says nothing instead of guessing.</dd>
        </div>
        <div>
          <dt>Read other languages</dt>
          <dd>The phrase list is English only. The colour check works in any language.</dd>
        </div>
      </dl>
    </section>
  );
}

export function App() {
  useEffect(startScroll, []);
  return (
    <>
      <Header />
      <main id="top">
        <Hero />
        <Story />
        <TryIt />
        <DemoPage />
        <Colours />
        <Ways />
        <Credit />
        <Limits />
        <section className="ending">
          <div className="wrap">
            <h2 data-wipe="">Run it on your site.</h2>
            <p>Free, open source and MIT licensed.</p>
            <div className="row">
              <Command>npx @listeningkit/slop-linter scan</Command>
              <a className="button outline" href={`${REPO}/issues`}>
                Report a problem
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <span>slop-linter</span>
        <a href={`${REPO}/blob/main/NOTICE.md`}>Licences and credits</a>
      </footer>
    </>
  );
}
