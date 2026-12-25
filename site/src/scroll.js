import Lenis from "lenis";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let lenis;

/** Moves the page to a place, eased where smooth scrolling is on. */
export const goTo = (place, options) => (lenis ? lenis.scrollTo(place, { duration: 0.9, ...options }) : scrollTo({ top: place }));

/** Eases the wheel, sends links on this page through the same easing, and wipes parts in as they arrive. */
export function startScroll() {
  if (reduced()) return () => {};
  lenis = new Lenis({ lerp: 0.12, autoRaf: true });
  const follow = (event) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const hash = event.target.closest?.("a[href^='#']")?.getAttribute("href");
    const target = hash && document.getElementById(hash.slice(1));
    if (!target) return;
    event.preventDefault();
    // A part that hasn't wiped in yet sits lower than where it will end up.
    goTo(target, { offset: -new DOMMatrix(getComputedStyle(target).transform).m42 });
    history.pushState(null, "", hash);
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  };
  document.addEventListener("click", follow);

  // Only parts below the fold wait. They move and wipe, and never fade, so their colours stay readable.
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.add("is-in");
        seen.unobserve(target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  for (const part of document.querySelectorAll("[data-wipe], .heading > *")) {
    if (part.getBoundingClientRect().top < innerHeight) continue;
    part.classList.add("wipe");
    seen.observe(part);
  }
  return () => {
    document.removeEventListener("click", follow);
    seen.disconnect();
    lenis.destroy();
    lenis = undefined;
  };
}
