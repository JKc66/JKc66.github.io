// /work/ app cards: the laptop and phone icons switch each card's view, and a tap on the picture does the same.
export function initDevices() {
  for (const card of document.querySelectorAll("[data-dv]")) {
    const views = [...card.querySelectorAll(".dv-sw button")];
    let show;
    const setView = (view) => {
      card.classList.toggle("m-desk", view === "desk");
      card.classList.toggle("m-phone", view === "phone");
      for (const b of views) b.setAttribute("aria-pressed", String(b.dataset.m === view));
      show?.();
    };
    for (const b of views) b.addEventListener("click", () => setView(b.dataset.m));
    card.querySelector(".dv-stage").addEventListener("click", () => {
      setView(card.classList.contains("m-desk") ? "phone" : "desk");
    });

    // Cards with more than one set of shots: pick the site (website or shop) and the theme.
    // A screen with no light shot of a site keeps its dark one, and the theme button hides there.
    const srcs = [...card.querySelectorAll(".dv-src [data-s]")];
    const th = card.querySelector(".dv-th");
    if (!srcs.length) continue;
    show = () => {
      const s = card.dataset.s;
      const view = card.querySelector(card.classList.contains("m-phone") ? ".dv-ph" : ".dv-scr");
      for (const screen of card.querySelectorAll(".dv-scr, .dv-ph")) {
        const shot = (t) => screen.querySelector(`img[data-k="${s}-${t}"]`);
        const on = shot(card.dataset.t) ?? shot("dark");
        for (const im of screen.querySelectorAll("img[data-k]")) im.classList.toggle("on", im === on);
      }
      for (const b of srcs) b.setAttribute("aria-pressed", String(b.dataset.s === s));
      if (th) {
        const light = card.dataset.t === "light";
        th.hidden = !view.querySelector(`img[data-k="${s}-light"]`);
        th.setAttribute("aria-pressed", String(light));
        th.setAttribute("aria-label", light ? th.dataset.tDark : th.dataset.tLight);
        th.title = th.getAttribute("aria-label");
      }
    };
    for (const b of srcs)
      b.addEventListener("click", () => {
        card.dataset.s = b.dataset.s;
        show();
      });
    th?.addEventListener("click", () => {
      card.dataset.t = card.dataset.t === "light" ? "dark" : "light";
      show();
    });
    show();
  }
}
