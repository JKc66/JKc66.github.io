// /work/ app cards: the laptop and phone icons switch each card's view, and a tap on the picture does the same.
export function initDevices() {
  for (const card of document.querySelectorAll("[data-dv]")) {
    const views = [...card.querySelectorAll(".dv-sw button")];
    const setView = (view) => {
      card.classList.toggle("m-desk", view === "desk");
      card.classList.toggle("m-phone", view === "phone");
      for (const b of views) b.setAttribute("aria-pressed", String(b.dataset.m === view));
    };
    for (const b of views) b.addEventListener("click", () => setView(b.dataset.m));
    card.querySelector(".dv-stage").addEventListener("click", () => {
      setView(card.classList.contains("m-desk") ? "phone" : "desk");
    });
  }
}
