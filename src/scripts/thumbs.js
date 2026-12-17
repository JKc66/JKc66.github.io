// Project thumbnails: WhatsRecall swaps phone and desktop on phones, others fade through their shots every 3 s.
// On touch screens a sideways swipe moves to the next or previous shot.
export function initThumbs() {
  const els = [...document.querySelectorAll("[data-swap]")];
  if (!els.length || !("IntersectionObserver" in window)) return;
  const narrow = matchMedia("(max-width: 719px)");
  const ar = document.documentElement.lang === "ar";

  els.forEach((el, k) => {
    const duo = el.classList.contains("duo");
    const imgs = duo ? [] : [...el.querySelectorAll(":scope > img")];
    const dots = [];
    let i = 0;
    let timer = 0;
    let visible = false;
    let hover = false;

    const show = (j) => {
      if (duo) {
        i = j % 2;
        el.classList.toggle("alt", i === 1);
        return;
      }
      imgs[i].classList.remove("on");
      i = (j + imgs.length) % imgs.length;
      imgs[i].classList.add("on");
      for (const [n, b] of dots.entries()) b.setAttribute("aria-current", String(n === i));
    };
    const tick = () => {
      if (duo && !narrow.matches) return;
      show(i + 1);
    };
    const stop = () => {
      clearInterval(timer);
      timer = 0;
    };
    const restart = () => {
      stop();
      if (visible && !hover) timer = setInterval(tick, 3000);
    };

    if (!duo) {
      el.classList.add("go");
      imgs[0].classList.add("on");
      if (el.hasAttribute("data-dots")) {
        const bar = document.createElement("div");
        bar.className = "thumb-dots";
        imgs.forEach((_, j) => {
          const b = document.createElement("button");
          b.type = "button";
          b.setAttribute("aria-label", ar ? `لقطة ${j + 1}` : `Screenshot ${j + 1}`);
          b.addEventListener("click", (event) => {
            event.stopPropagation();
            show(j);
            restart();
          });
          bar.append(b);
          dots.push(b);
        });
        el.append(bar);
        dots[0].setAttribute("aria-current", "true");
      }
    }

    new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visible = entry.isIntersecting;
          if (visible && !timer) setTimeout(restart, (k % 3) * 900);
          else if (!visible) stop();
        }
      },
      { threshold: 0.35 },
    ).observe(el);

    // Swipe left or right on touch screens to change the shot.
    let x0 = null;
    let y0 = 0;
    let side = false;
    let swallow = false;
    el.addEventListener(
      "touchstart",
      (event) => {
        const t = event.touches[0];
        x0 = t.clientX;
        y0 = t.clientY;
        side = false;
      },
      { passive: true },
    );
    el.addEventListener(
      "touchmove",
      (event) => {
        if (x0 === null || side) return;
        const t = event.touches[0];
        const dx = t.clientX - x0;
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(t.clientY - y0) * 1.2) side = true;
      },
      { passive: true },
    );
    el.addEventListener("touchend", (event) => {
      if (x0 === null) return;
      const dx = event.changedTouches[0].clientX - x0;
      x0 = null;
      if (!side || Math.abs(dx) < 35 || (duo && !narrow.matches)) return;
      const step = (dx < 0 ? 1 : -1) * (ar ? -1 : 1);
      show(i + step);
      restart();
      swallow = true;
      setTimeout(() => {
        swallow = false;
      }, 400);
    });
    el.addEventListener(
      "click",
      (event) => {
        if (!swallow) return;
        event.preventDefault();
        event.stopPropagation();
        swallow = false;
      },
      true,
    );

    const card = el.closest(".card") || el;
    card.addEventListener("mouseenter", () => {
      hover = true;
      stop();
    });
    card.addEventListener("mouseleave", () => {
      hover = false;
      restart();
    });
  });
}
