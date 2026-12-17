// More builds: the group links dim the other chips, and a tap opens a chip into a short card.
export function initBuilds() {
  const root = document.querySelector("[data-builds]");
  if (!root) return;
  const keys = [...root.querySelectorAll(".mb-key button")];
  const chips = [...root.querySelectorAll(".mb-p")];

  for (const key of keys) {
    key.addEventListener("click", () => {
      for (const k of keys) k.setAttribute("aria-pressed", String(k === key));
      for (const chip of chips) chip.classList.toggle("dim", !!key.dataset.g && chip.dataset.g !== key.dataset.g);
    });
  }

  const setOpen = (chip, open) => {
    chip.classList.toggle("open", open);
    chip.querySelector(".mb-b").setAttribute("aria-expanded", String(open));
  };
  for (const chip of chips) {
    chip.querySelector(".mb-b").addEventListener("click", () => {
      const wasOpen = chip.classList.contains("open");
      for (const c of chips) setOpen(c, false);
      if (!wasOpen) setOpen(chip, true);
    });
  }
}
