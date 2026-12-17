// Image viewer: a link from a picture to its full-size file opens in an overlay on the page.
// Close with the button, Esc or a tap outside the picture; move with the arrows, arrow keys or a swipe.
const svg = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function initLightbox() {
  const links = [...document.querySelectorAll('a[href^="/assets/img/"]')].filter((a) => a.querySelector("img"));
  if (!links.length || !window.HTMLDialogElement) return;
  const ar = document.documentElement.lang === "ar";
  const t = ar
    ? { close: "إغلاق", prev: "الصورة السابقة", next: "الصورة التالية", label: "عرض الصورة" }
    : { close: "Close", prev: "Previous image", next: "Next image", label: "Image viewer" };

  const box = document.createElement("dialog");
  box.className = "lb";
  box.setAttribute("aria-label", t.label);
  box.innerHTML = `<figure class="lb-fig"><img alt=""><figcaption><span class="lb-cap"></span><span class="lb-n"></span></figcaption></figure>
<button type="button" class="lb-x" aria-label="${t.close}">${svg("M6 6l12 12M18 6L6 18")}</button>
<button type="button" class="lb-p" aria-label="${t.prev}">${svg("M15 6l-6 6 6 6")}</button>
<button type="button" class="lb-f" aria-label="${t.next}">${svg("M9 6l6 6-6 6")}</button>`;
  document.body.append(box);
  const img = box.querySelector("img");
  const cap = box.querySelector(".lb-cap");
  const num = box.querySelector(".lb-n");
  const many = links.length > 1;
  box.classList.toggle("many", many);
  let i = 0;

  const show = (j) => {
    i = (j + links.length) % links.length;
    const a = links[i];
    const pic = a.querySelector("img");
    img.src = a.getAttribute("href");
    img.alt = pic.alt;
    const fc = a.closest("figure")?.querySelector("figcaption");
    cap.textContent = fc ? fc.textContent.replace(/\s+/g, " ").trim() : "";
    num.textContent = many ? `${i + 1} / ${links.length}` : "";
  };
  const step = (d) => many && show(i + d);

  links.forEach((a, j) => {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      show(j);
      box.showModal();
      document.documentElement.classList.add("lb-open");
    });
  });
  box.addEventListener("close", () => {
    document.documentElement.classList.remove("lb-open");
    links[i].focus({ preventScroll: true });
  });
  box.querySelector(".lb-x").addEventListener("click", () => box.close());
  box.querySelector(".lb-p").addEventListener("click", () => step(-1));
  box.querySelector(".lb-f").addEventListener("click", () => step(1));
  box.addEventListener("click", (e) => {
    if (e.target === box || e.target.classList.contains("lb-fig")) box.close();
  });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") step(ar ? -1 : 1);
    else if (e.key === "ArrowLeft") step(ar ? 1 : -1);
  });

  let x0 = null;
  let y0 = 0;
  box.addEventListener(
    "touchstart",
    (e) => {
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    },
    { passive: true },
  );
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    step(dx < 0 !== ar ? 1 : -1);
  });
}
