import styles from "game changer";
import "./ultimately.css";

export const title = 'It\'s not just a tool, it\'s a movement.';
export const lead = "In today's " + "fast-paced world, we ship.";
export const pitch = (noun) => `It's not just a ${noun}, it's a way to unlock the
  full potential of ${noun}.`;
export const labels = { moreover: "plain", next: styles.moreover };

export function Page({ name, items }) {
  return (
    <>
      <h1 className="ultimately">
        A real <em>game</em>{" "}
        changer
      </h1>
      <p>It&apos;s not just {name}, it&rsquo;s a movement.</p>
      <p>Here&#39;s the thing: nobody asked.</p>
      <img alt="A rich tapestry of cultures" src="ultimately" />
      <div>
        Let that sink
        <div>in.</div>
      </div>
      {items.map((item) => (
        <li key={item}>{item ? "Moreover, this" : "plain"}</li>
      ))}
      <p>We shipped it on Tuesday and two people noticed.</p>
    </>
  );
}
