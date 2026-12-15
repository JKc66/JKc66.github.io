// "My year in code": year switch, month bar details, and the count-up on the big number.

import { renderNote, renderTiles } from "./github-view.js";

function countUp(el) {
  const to = Number(el.dataset.count);
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / 1100);
    el.textContent = Math.round(to * (1 - (1 - p) ** 3)).toLocaleString("en-US");
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function initGithub() {
  const app = document.querySelector("[data-gh]");
  const data = document.getElementById("gh-data");
  if (!app || !data) return;
  const view = JSON.parse(data.textContent);
  const lang = app.dataset.lang;
  const bento = app.querySelector(".bento");
  const note = app.querySelector(".gh-note");

  const select = (key) => {
    if (!view.views[key]) return;
    bento.innerHTML = renderTiles(view, key, lang);
    note.textContent = renderNote(view, key, lang);
    for (const b of app.querySelectorAll(".gh-years button")) {
      b.setAttribute("aria-pressed", String(b.dataset.year === key));
    }
    countUp(bento.querySelector("[data-count]"));
  };

  app.addEventListener("click", (e) => {
    const year = e.target.closest("[data-year]");
    if (year) select(year.dataset.year);
  });

  // Hover or tap a bar to read its number.
  const show = (e) => {
    const bar = e.target.closest(".mbars i");
    if (!bar) return;
    for (const on of bento.querySelectorAll(".mbars i.on")) on.classList.remove("on");
    bar.classList.add("on");
    bento.querySelector(".rd").textContent = bar.dataset.tip;
  };
  bento.addEventListener("pointerover", show);
  bento.addEventListener("click", show);

  const big = bento.querySelector("[data-count]");
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((en) => en.isIntersecting)) return;
    io.disconnect();
    countUp(big);
  });
  io.observe(big);
}
