// "My year in code": year switch, view switch (tiles, calendar, terminal), month bar details,
// and the count-up on the big number.

import { renderCalendar } from "./github-calendar.js";
import { renderTerminal } from "./github-terminal.js";
import { MODES, renderNote, renderTiles } from "./github-view.js";

const STORE = "gh-view";

function countUp(el) {
  if (!el) return;
  const to = Number(el.dataset.count);
  const start = performance.now();
  const step = (now) => {
    // The first frame can be stamped a little before start; never count below zero.
    const p = Math.min(1, Math.max(0, (now - start) / 1100));
    el.textContent = Math.round(to * (1 - (1 - p) ** 3)).toLocaleString("en-US");
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function savedMode() {
  try {
    const m = localStorage.getItem(STORE);
    return MODES.includes(m) ? m : "tiles";
  } catch {
    return "tiles";
  }
}

function saveMode(mode) {
  try {
    localStorage.setItem(STORE, mode);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
}

// Types the terminal's lines out one at a time.
function typeOut(pre) {
  const lines = [...pre.querySelectorAll(".ln")];
  let shown = 0;
  pre.classList.add("typing");
  const timer = setInterval(() => {
    lines[shown].classList.add("show");
    shown += 1;
    if (shown >= lines.length) {
      clearInterval(timer);
      pre.classList.remove("typing");
    }
  }, 45);
  return () => clearInterval(timer);
}

export function initGithub() {
  const app = document.querySelector("[data-gh]");
  const data = document.getElementById("gh-data");
  if (!app || !data) return;
  const view = JSON.parse(data.textContent);
  const lang = app.dataset.lang;
  const rtl = document.documentElement.dir === "rtl";
  const body = app.querySelector(".gh-body");
  const note = app.querySelector(".gh-note");
  const pressed = app.querySelector(".gh-years [aria-pressed='true']");
  let key = pressed ? pressed.dataset.year : String(view.years[view.years.length - 1]);
  let mode = "tiles";
  let stop = () => {};
  let seen = false;

  const draw = (animate) => {
    stop();
    stop = () => {};
    if (mode === "calendar") body.innerHTML = renderCalendar(view, key, lang);
    else if (mode === "terminal") body.innerHTML = renderTerminal(view, key);
    else body.innerHTML = `<div class="bento">${renderTiles(view, key, lang)}</div>`;
    body.dataset.mode = mode;
    note.textContent = renderNote(view, key, lang);

    const scroll = body.querySelector(".cal-scroll");
    if (scroll) {
      // Show the latest weeks first; in Arabic they sit at the left end.
      scroll.scrollLeft = rtl ? -scroll.scrollWidth : scroll.scrollWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => scroll.classList.add("on")));
    }
    if (!animate) return;
    const pre = body.querySelector(".term-out");
    if (pre) stop = typeOut(pre);
    countUp(body.querySelector("[data-count]"));
  };

  const pressIn = (selector, attr, value) => {
    for (const b of app.querySelectorAll(selector)) b.setAttribute("aria-pressed", String(b.dataset[attr] === value));
  };

  app.addEventListener("click", (e) => {
    const year = e.target.closest("[data-year]");
    if (year && view.views[year.dataset.year]) {
      key = year.dataset.year;
      pressIn("[data-year]", "year", key);
      draw(true);
      return;
    }
    const m = e.target.closest("[data-mode]");
    if (m && MODES.includes(m.dataset.mode) && m.dataset.mode !== mode) {
      mode = m.dataset.mode;
      saveMode(mode);
      pressIn("[data-mode]", "mode", mode);
      draw(true);
    }
  });

  // Hover or tap a month bar to read its number (tiles view).
  const show = (e) => {
    const bar = e.target.closest(".mbars i");
    if (!bar) return;
    for (const on of body.querySelectorAll(".mbars i.on")) on.classList.remove("on");
    bar.classList.add("on");
    body.querySelector(".rd").textContent = bar.dataset.tip;
  };
  body.addEventListener("pointerover", show);
  body.addEventListener("click", show);

  // Come back to the view picked last time.
  const start = savedMode();
  if (start !== "tiles") {
    mode = start;
    pressIn("[data-mode]", "mode", mode);
    draw(false);
  }

  // Animate the first view once the section scrolls into sight.
  const io = new IntersectionObserver((entries) => {
    if (seen || !entries.some((en) => en.isIntersecting)) return;
    seen = true;
    io.disconnect();
    draw(true);
  });
  io.observe(app);
}
