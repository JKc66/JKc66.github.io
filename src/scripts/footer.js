// Footer interactions: back-to-top, JK signature SMIL stroke animation, pointer glow, and ECG trace pulse.
export function initFooter() {
  document.querySelectorAll("[data-top]").forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      event.preventDefault();
      scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  const foot = document.querySelector(".foot");
  if (!foot) return;

  const sig = foot.querySelector(".sig");
  // SMIL inside the mask repaints reliably in every browser.
  // Timed like a pen: one steady speed (each stroke's time matches its length), short lifts between
  // strokes, and a quick flick on the last one, about 1.3s in all.
  const duration = 1.6;
  const steps = [
    ["s1", 0.12, 0.7, ".3 0 .6 1"],
    ["s2", 0.78, 1.07, ".25 0 .55 1"],
    ["s3", 1.13, 1.33, ".25 0 .55 1"],
    ["s4", 1.37, 1.52, ".35 0 .9 .7"],
  ];
  const anims = [];

  if (sig) {
    for (const [cls, t0, t1, ease] of steps) {
      const path = sig.querySelector(`.${cls}`);
      if (!path) continue;
      path.setAttribute("stroke-dashoffset", "1");
      const anim = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      const key = (v) => (v / duration).toFixed(4);
      for (const [name, value] of Object.entries({
        attributeName: "stroke-dashoffset",
        values: "1;1;0;0",
        keyTimes: `0;${key(t0)};${key(t1)};1`,
        calcMode: "spline",
        keySplines: `0 0 1 1;${ease};0 0 1 1`,
        dur: `${duration}s`,
        begin: "indefinite",
        fill: "freeze",
      })) {
        anim.setAttribute(name, value);
      }
      path.appendChild(anim);
      anims.push(anim);
    }
  }

  const sign = () => {
    anims.forEach((anim) => {
      try {
        anim.beginElement();
      } catch {}
    });
  };

  if (anims.length && !anims[0].beginElement) {
    for (const el of sig.querySelectorAll("[pathLength]")) {
      el.setAttribute("stroke-dashoffset", "0");
    }
  }
  foot.querySelector(".sigbtn")?.addEventListener("click", sign);

  if (!("IntersectionObserver" in window)) {
    foot.classList.add("on");
    sign();
  } else {
    new IntersectionObserver(
      (entries, observer) => {
        if (entries[0].isIntersecting) {
          foot.classList.add("on");
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    ).observe(foot);

    if (sig) {
      new IntersectionObserver(
        (entries, observer) => {
          if (entries[0].isIntersecting) {
            sign();
            observer.disconnect();
          }
        },
        { threshold: 0.9 },
      ).observe(sig);
    }
  }

  const setPointer = (x, y) => {
    const rect = foot.getBoundingClientRect();
    foot.style.setProperty("--mx", `${x - rect.left}px`);
    foot.style.setProperty("--my", `${y - rect.top}px`);
  };
  foot.addEventListener("pointermove", (event) => setPointer(event.clientX, event.clientY), { passive: true });

  let touchTimer;
  const onTouch = (event) => {
    const touch = event.touches[0];
    if (!touch) return;
    setPointer(touch.clientX, touch.clientY);
    clearTimeout(touchTimer);
    foot.classList.add("touch");
  };
  foot.addEventListener("touchstart", onTouch, { passive: true });
  foot.addEventListener("touchmove", onTouch, { passive: true });
  foot.addEventListener(
    "touchend",
    () => {
      clearTimeout(touchTimer);
      touchTimer = setTimeout(() => foot.classList.remove("touch"), 900);
    },
    { passive: true },
  );

  // ECG trace: pulse runs along the line after JK is signed, periodically, and on hover/tap
  const trace = foot.querySelector("[data-trace]");
  if (!trace) return;

  let busy = false;
  let loop;
  const leds = [...foot.querySelectorAll("nav a:not(.totop)")];
  const chase = () => {
    leds.forEach((anchor, i) => {
      setTimeout(() => anchor.classList.add("lit"), i * 150);
      setTimeout(() => anchor.classList.remove("lit"), i * 150 + 520);
    });
  };
  const fire = () => {
    if (busy) return;
    busy = true;
    trace.classList.remove("go");
    void trace.getBoundingClientRect();
    trace.classList.add("go");
    setTimeout(chase, 1500);
    setTimeout(() => {
      busy = false;
    }, 2200);
  };

  foot.addEventListener(
    "touchstart",
    (event) => {
      if (!event.target.closest("a, button")) fire();
    },
    { passive: true },
  );
  foot.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") fire();
  });
  trace.addEventListener("click", fire);
  trace.addEventListener("pointerenter", fire);

  if (!("IntersectionObserver" in window)) return;
  new IntersectionObserver(
    ([entry]) => {
      clearInterval(loop);
      clearTimeout(trace._d);
      if (entry.isIntersecting) {
        trace._d = setTimeout(fire, foot.classList.contains("on") ? 300 : 3100);
        loop = setInterval(fire, 6500);
      }
    },
    { threshold: 0.2 },
  ).observe(foot);
}
