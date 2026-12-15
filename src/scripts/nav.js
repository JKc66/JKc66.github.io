// Header scroll border, --navh height variable for mobile offset, and mobile menu drawer.
export function initNav() {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const updateHeight = () => document.documentElement.style.setProperty("--navh", `${nav.offsetHeight}px`);
  updateHeight();
  addEventListener("resize", updateHeight);

  const burger = nav.querySelector(".burger");
  if (!burger) return;

  const setOpen = (open) => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
  };

  burger.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
  for (const link of nav.querySelectorAll(".menu a")) {
    link.addEventListener("click", () => setOpen(false));
  }
  addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target)) setOpen(false);
  });
  matchMedia("(min-width: 720px)").addEventListener("change", () => setOpen(false));
}
