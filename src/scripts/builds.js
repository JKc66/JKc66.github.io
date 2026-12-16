// More builds: the colour tiles filter the list, a tap opens a tile, and on phones a button shows the rest.
export function initBuilds() {
  const root = document.querySelector("[data-builds]");
  if (!root) return;
  const heads = [...root.querySelectorAll(".mb-h")];
  const cards = [...root.querySelectorAll(".mb-c")];

  for (const head of heads) {
    head.addEventListener("click", () => {
      const wasOn = head.getAttribute("aria-pressed") === "true";
      for (const h of heads) h.setAttribute("aria-pressed", "false");
      if (!wasOn) head.setAttribute("aria-pressed", "true");
      root.classList.toggle("f", !wasOn);
      for (const card of cards) card.hidden = !wasOn && card.dataset.g !== head.dataset.g;
    });
  }

  const setOpen = (card, open) => {
    card.classList.toggle("open", open);
    card.querySelector(".mb-d")?.setAttribute("aria-expanded", String(open));
  };
  for (const card of cards) {
    card.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      const wasOpen = card.classList.contains("open");
      for (const c of cards) setOpen(c, false);
      if (!wasOpen) setOpen(card, true);
    });
  }

  const more = root.querySelector(".mb-more");
  if (more) {
    more.addEventListener("click", () => {
      const all = root.classList.toggle("all");
      more.textContent = all ? more.dataset.less : more.dataset.more;
    });
  }
}
