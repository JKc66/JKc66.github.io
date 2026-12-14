// Shared script for every page. Source of truth: `node tools/inline.mjs` minifies it
// into each page's <script id="js"> block.
(() => {
  const root = document.documentElement;
  const dark = () =>
    (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";

  // Theme: dark for new visitors (set in each page head); the toggle choice is remembered
  const btn = document.getElementById("theme");
  const paint = () => {
    const d = dark();
    if (btn)
      btn.setAttribute(
        "aria-label",
        document.documentElement.lang === "ar"
          ? d
            ? "التبديل إلى المظهر الفاتح"
            : "التبديل إلى المظهر الداكن"
          : d
            ? "Switch to light theme"
            : "Switch to dark theme",
      );
    document.querySelectorAll("meta[name=theme-color]").forEach((m) => {
      m.content = d ? "#111111" : "#f7f6f3";
    });
  };
  paint();
  if (btn)
    btn.addEventListener("click", () => {
      root.dataset.theme = dark() ? "light" : "dark";
      try {
        localStorage.setItem("theme", root.dataset.theme);
      } catch (e) {}
      paint();
    });

  // Header border once the page scrolls
  const nav = document.querySelector(".nav");
  if (nav) {
    const s = () => nav.classList.toggle("scrolled", scrollY > 8);
    addEventListener("scroll", s, { passive: true });
    s();
  }

  // Phones: the header is fixed, so keep room for its height; the menu button opens the sections, CV and language
  if (nav) {
    const room = () => document.documentElement.style.setProperty("--navh", nav.offsetHeight + "px");
    room();
    addEventListener("resize", room);
    const burger = nav.querySelector(".burger");
    if (burger) {
      const set = (o) => {
        nav.classList.toggle("open", o);
        burger.setAttribute("aria-expanded", o);
      };
      burger.addEventListener("click", () => set(!nav.classList.contains("open")));
      nav.querySelectorAll(".menu a").forEach((a) => a.addEventListener("click", () => set(false)));
      addEventListener("keydown", (e) => {
        if (e.key === "Escape") set(false);
      });
      document.addEventListener("click", (e) => {
        if (!nav.contains(e.target)) set(false);
      });
      matchMedia("(min-width: 720px)").addEventListener("change", () => set(false));
    }
  }

  // Instagram post: the photo shows at once; Instagram's official embed loads on its own once the
  // page has finished loading and the post is within ~1.5 screens, so it never slows first paint.
  // A tap loads it straight away.
  const igs = document.querySelectorAll("[data-ig]");
  const igLoad = (b) => {
    if (b.dataset.on) return;
    b.dataset.on = 1;
    const url = b.dataset.ig,
      q = document.createElement("blockquote");
    q.className = "instagram-media";
    q.setAttribute("data-instgrm-permalink", url + "?utm_source=ig_embed");
    q.setAttribute("data-instgrm-version", "14");
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "View this post on Instagram";
    q.append(a);
    b.after(q);
    // Blocked or offline: keep the photo and drop the empty embed
    const box = b.closest(".ig-box");
    if (box)
      setTimeout(() => {
        if (!box.querySelector("iframe")) box.classList.add("off");
      }, 10000);
    if (window.instgrm) {
      instgrm.Embeds.process();
      return;
    }
    if (document.getElementById("ig-js")) return;
    const s = document.createElement("script");
    s.id = "ig-js";
    s.async = true;
    s.src = "https://www.instagram.com/embed.js";
    document.body.append(s);
  };
  if (igs.length) {
    igs.forEach((b) => b.addEventListener("click", () => igLoad(b)));
    const watch = () => {
      if (!("IntersectionObserver" in window)) return igs.forEach(igLoad);
      const o = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (e.isIntersecting) {
              o.unobserve(e.target);
              igLoad(e.target);
            }
          }),
        { rootMargin: "150% 0px" },
      );
      igs.forEach((b) => o.observe(b));
    };
    if (document.readyState === "complete") watch();
    else addEventListener("load", watch, { once: true });
  }

  // Reveal on scroll. Threshold 0 so tall blocks on phones still show.
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }),
    { threshold: 0, rootMargin: "0px 0px -6% 0px" },
  );
  items.forEach((el) => io.observe(el));
  // A fast flick can skip past a block between frames; show anything already above the screen
  let tick = 0;
  addEventListener(
    "scroll",
    () => {
      if (tick) return;
      tick = requestAnimationFrame(() => {
        tick = 0;
        items.forEach((el) => {
          if (!el.classList.contains("in") && el.getBoundingClientRect().top < innerHeight) {
            el.classList.add("in");
            io.unobserve(el);
          }
        });
      });
    },
    { passive: true },
  );

  // Neural net on the signal board: a pulse lights one path through it
  const board = document.querySelector(".board");
  if (!board) return;
  const NS = "http://www.w3.org/2000/svg";
  const layers = [3, 5, 5, 2];
  const pts = layers.map((n, i) => Array.from({ length: n }, (_, j) => [340 + i * 60, 70 + (160 / (n + 1)) * (j + 1)]));
  const gE = board.querySelector("#nn .edges"),
    gN = board.querySelector("#nn .nodes");
  const nodes = [],
    edges = [];
  const mk = (t, a) => {
    const el = document.createElementNS(NS, t);
    for (const k in a) el.setAttribute(k, a[k]);
    return el;
  };
  pts.forEach((col, i) => {
    nodes[i] = [];
    edges[i] = [];
    if (i)
      pts[i - 1].forEach((a, ai) =>
        col.forEach((b, bi) => {
          const l = mk("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "edge" });
          l.style.setProperty("--d", i * 0.3 + "s");
          l.dataset.a = ai;
          l.dataset.b = bi;
          gE.appendChild(l);
          edges[i].push(l);
        }),
      );
  });
  pts.forEach((col, i) =>
    col.forEach((p) => {
      const c = mk("circle", { cx: p[0], cy: p[1], r: 7, class: "node" });
      c.style.setProperty("--d", i * 0.3 + "s");
      gN.appendChild(c);
      nodes[i].push(c);
    }),
  );
  let busy = false;
  const pass = () => {
    if (busy) return;
    busy = true;
    const pick = layers.map((n) => Math.floor(Math.random() * n));
    board.querySelectorAll("#nn .on, #nn .hot").forEach((e) => e.classList.remove("on", "hot"));
    layers.forEach((n, i) =>
      setTimeout(() => {
        nodes[i][pick[i]].classList.add("on");
        if (i)
          edges[i].forEach((l) => {
            if (+l.dataset.a === pick[i - 1] && +l.dataset.b === pick[i]) l.classList.add("hot");
          });
        if (i === layers.length - 1)
          setTimeout(() => {
            busy = false;
          }, 500);
      }, 260 * i),
    );
  };
  board.addEventListener("pointerdown", pass);
  let timer;
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (e.isIntersecting) {
      pass();
      timer = setInterval(pass, 1800);
    }
  }).observe(board);
})();

// Back to top
document.querySelectorAll("[data-top]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    scrollTo({ top: 0, behavior: "smooth" });
  }),
);

// footer: JK gets signed stroke by stroke when it comes into view; a soft glow follows the pointer or finger
(() => {
  const f = document.querySelector(".foot");
  if (!f) return;
  const sig = f.querySelector(".sig");
  // SMIL inside the mask: repaints reliably in every browser
  const T = 3.4,
    steps = [
      ["s1", 0.3, 1.45, ".45 0 .35 1"],
      ["s2", 1.6, 2.1, ".42 0 .58 1"],
      ["s3", 2.2, 2.65, ".42 0 .58 1"],
      ["s4", 2.75, 3.3, "0 0 .58 1"],
    ];
  const anims = [];
  if (sig)
    for (const [c, t0, t1, ease] of steps) {
      const path = sig.querySelector("." + c);
      if (!path) continue;
      path.setAttribute("stroke-dashoffset", "1");
      const an = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      const k = (v) => (v / T).toFixed(4);
      Object.entries({
        attributeName: "stroke-dashoffset",
        values: "1;1;0;0",
        keyTimes: `0;${k(t0)};${k(t1)};1`,
        calcMode: "spline",
        keySplines: `0 0 1 1;${ease};0 0 1 1`,
        dur: T + "s",
        begin: "indefinite",
        fill: "freeze",
      }).forEach(([n, v]) => an.setAttribute(n, v));
      path.appendChild(an);
      anims.push(an);
    }
  const sign = () =>
    anims.forEach((a) => {
      try {
        a.beginElement();
      } catch (e) {}
    });
  if (anims.length && !anims[0].beginElement)
    sig.querySelectorAll("[pathLength]").forEach((x) => x.setAttribute("stroke-dashoffset", "0"));
  f.querySelector(".sigbtn")?.addEventListener("click", sign);
  if (!("IntersectionObserver" in window)) {
    f.classList.add("on");
    sign();
    return;
  }
  new IntersectionObserver(
    (es, o) => {
      if (es[0].isIntersecting) {
        f.classList.add("on");
        o.disconnect();
      }
    },
    { threshold: 0.15 },
  ).observe(f);
  if (sig)
    new IntersectionObserver(
      (es, o) => {
        if (es[0].isIntersecting) {
          sign();
          o.disconnect();
        }
      },
      { threshold: 0.9 },
    ).observe(sig);
  const at = (x, y) => {
    const r = f.getBoundingClientRect();
    f.style.setProperty("--mx", x - r.left + "px");
    f.style.setProperty("--my", y - r.top + "px");
  };
  f.addEventListener("pointermove", (e) => at(e.clientX, e.clientY), { passive: true });
  let off;
  const touch = (e) => {
    const t = e.touches[0];
    if (!t) return;
    at(t.clientX, t.clientY);
    clearTimeout(off);
    f.classList.add("touch");
  };
  f.addEventListener("touchstart", touch, { passive: true });
  f.addEventListener("touchmove", touch, { passive: true });
  f.addEventListener(
    "touchend",
    () => {
      clearTimeout(off);
      off = setTimeout(() => f.classList.remove("touch"), 900);
    },
    { passive: true },
  );
})();

// footer trace: a pulse runs along the line after JK is signed, then now and then, and on hover or tap
(() => {
  const t = document.querySelector("[data-trace]");
  if (!t) return;
  const f = t.closest(".foot");
  let busy = false,
    loop;
  const leds = [...f.querySelectorAll("nav a:not(.totop)")];
  const chase = () =>
    leds.forEach((a, i) => {
      setTimeout(() => a.classList.add("lit"), i * 150);
      setTimeout(() => a.classList.remove("lit"), i * 150 + 520);
    });
  const fire = () => {
    if (busy) return;
    busy = true;
    t.classList.remove("go");
    void t.getBoundingClientRect();
    t.classList.add("go");
    setTimeout(chase, 1500);
    setTimeout(() => {
      busy = false;
    }, 2200);
  };
  f.addEventListener(
    "touchstart",
    (e) => {
      if (!e.target.closest("a, button")) fire();
    },
    { passive: true },
  );
  f.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") fire();
  });
  t.addEventListener("click", fire);
  t.addEventListener("pointerenter", fire);
  if (!("IntersectionObserver" in window)) return;
  new IntersectionObserver(
    ([e]) => {
      clearInterval(loop);
      clearTimeout(t._d);
      if (e.isIntersecting) {
        t._d = setTimeout(fire, f.classList.contains("on") ? 300 : 3100);
        loop = setInterval(fire, 6500);
      }
    },
    { threshold: 0.2 },
  ).observe(f);
})();
