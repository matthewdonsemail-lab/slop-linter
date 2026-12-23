import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";

customElements.define(
  "sloppy-badge",
  class extends HTMLElement {
    connectedCallback() {
      this.attachShadow({ mode: "closed" }).innerHTML = "<p>Unlock the full potential of web components.</p>";
    }
  },
);

createRoot(document.getElementById("root")).render(<App />);
