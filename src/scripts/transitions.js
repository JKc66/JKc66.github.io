// Page transitions: the theme and language switches animate instead of flashing.
// Browsers without View Transitions switch instantly, as before.
const root = document.documentElement;

// Theme: the new theme grows in a circle from the toggle
export function swapTheme(apply, from) {
  if (!document.startViewTransition) return apply();
  root.classList.add("vt-theme");
  const vt = document.startViewTransition(apply);
  if (from) {
    vt.ready.then(() => {
      const r = from.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    });
  }
  vt.finished.finally(() => root.classList.remove("vt-theme"));
}

// Language: only the language links animate; every other link opens as usual
export function initLangTransition() {
  let lang = false;
  addEventListener("click", (e) => {
    lang = !!e.target.closest?.("a[hreflang]");
  });
  addEventListener("pageswap", (e) => {
    if (e.viewTransition && !lang) e.viewTransition.skipTransition();
  });
}
