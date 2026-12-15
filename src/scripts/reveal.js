// Reveal on scroll with threshold 0 and a rAF fallback for fast flick scrolling.
export function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0, rootMargin: "0px 0px -6% 0px" },
  );
  items.forEach((el) => observer.observe(el));

  let tick = 0;
  addEventListener(
    "scroll",
    () => {
      if (tick) return;
      tick = requestAnimationFrame(() => {
        tick = 0;
        items.forEach((el) => {
          if (!el.classList.contains("in") && el.getBoundingClientRect().top < innerHeight) {
            el.classList.add("in");
            observer.unobserve(el);
          }
        });
      });
    },
    { passive: true },
  );
}
