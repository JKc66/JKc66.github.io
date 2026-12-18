import { initLangTransition } from "./transitions.js";

initLangTransition();

// PDF.js CV viewer with accessible link overlays and crisp HiDPI rendering.
addEventListener("DOMContentLoaded", () => {
  // Each CV page names its PDF (English /cv.pdf, Arabic /cv-ar.pdf) and its own wording
  const box = document.getElementById("pages");
  const pdf = box.dataset.pdf || "/cv.pdf";
  const ar = document.documentElement.lang === "ar";

  // Fresh address on every visit so a new CV shows immediately after deploy
  const fresh = `${pdf}?t=${Date.now()}`;
  document.querySelectorAll(`a[href^="${pdf}"]`).forEach((anchor) => {
    anchor.href = fresh;
  });
  initDownload();

  // Return in history when arriving from this site so the previous page keeps its scroll position
  const back = document.getElementById("back");
  try {
    // Not when the visitor came from the other-language CV, or Back would only swap languages
    const from = document.referrer ? new URL(document.referrer) : null;
    if (from && from.origin === location.origin && !from.pathname.startsWith("/cv/") && history.length > 1) {
      back.addEventListener("click", (event) => {
        event.preventDefault();
        history.back();
      });
    }
  } catch {}

  const load = document.getElementById("load");
  const fail = () => {
    load.innerHTML = ar
      ? `تعذّر عرض السيرة الذاتية هنا. <a href="${fresh}">افتح ملف PDF</a>`
      : `The CV could not be shown here. <a href="${fresh}">Open the PDF</a>`;
  };
  if (!window.pdfjsLib) return fail();

  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "/cv/pdfjs/pdf.worker.min.js";
  let doc;
  let lastWidth = 0;

  const renderPages = async (width) => {
    // Sharp enough to pinch-zoom on phones: at least 1700px across, at most 2600px
    const dpr = Math.min(Math.max(Math.min(window.devicePixelRatio || 1, 2.5), 1700 / width), 2600 / width);
    const frag = document.createDocumentFragment();

    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (width / base.width) * dpr });

      const wrap = document.createElement("div");
      wrap.className = "page";
      wrap.setAttribute("role", "group");
      wrap.setAttribute(
        "aria-label",
        ar ? `صفحة ${n} من ${doc.numPages} من السيرة الذاتية` : `CV page ${n} of ${doc.numPages}`,
      );

      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.setAttribute("aria-hidden", "true");
      wrap.appendChild(canvas);

      await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;

      // PDFs split one link into several boxes; render every hit box, but expose each URL once to screen readers
      const cssVp = page.getViewport({ scale: width / base.width });
      const textItems = (await page.getTextContent()).items.filter((t) => t.str.trim());
      const textUnder = (rect) =>
        textItems
          .filter((t) => {
            const x = t.transform[4];
            const y = t.transform[5];
            return (
              x + t.width / 2 >= rect[0] - 1 && x + t.width / 2 <= rect[2] + 1 && y >= rect[1] - 2 && y <= rect[3] + 1
            );
          })
          .map((t) => t.str.trim())
          .join(" ");

      const groups = new Map();
      (await page.getAnnotations()).forEach((annot) => {
        if (annot.subtype !== "Link" || !annot.url) return;
        if (!groups.has(annot.url)) groups.set(annot.url, []);
        groups.get(annot.url).push(annot.rect);
      });

      const boxes = [];
      groups.forEach((rects, url) => {
        let words = rects
          .map(textUnder)
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .replace(/^[\s,.;:()]+|[\s,.;:()]+$/g, "");
        // PDF.js returns Arabic words in visual order; read them right to left for screen readers
        if (ar && /[\u0600-\u06ff]/.test(words)) words = words.split(" ").reverse().join(" ");
        let host = "";
        try {
          host = new URL(url).hostname.replace(/^www\./, "");
        } catch {}

        const name = url.startsWith("mailto:")
          ? `Email ${url.slice(7)}`
          : url.startsWith("tel:")
            ? `Phone ${words || url.slice(4)}`
            : words && host && words.toLowerCase() !== host
              ? `${words} (${host})`
              : words || host || url;

        rects.forEach((rect, i) => {
          const r = cssVp.convertToViewportRectangle(rect);
          const x = Math.min(r[0], r[2]);
          const y = Math.min(r[1], r[3]);
          const link = document.createElement("a");
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener";
          if (i === 0) {
            link.setAttribute("aria-label", `${name}, opens in a new tab`);
          } else {
            link.setAttribute("aria-hidden", "true");
            link.tabIndex = -1;
          }

          // Give small links at least a 24px hit area centered on the text
          const h = Math.abs(r[3] - r[1]);
          const hh = Math.max(h, 24);
          const wd = Math.abs(r[2] - r[0]);
          const ww = Math.max(wd, 24);
          boxes.push({ link, l: x - (ww - wd) / 2, r: x + (ww + wd) / 2, tl: x, tr: x + wd, t: y - (hh - h) / 2, hh });
        });
      });

      // Enlarged hit areas must not cover a neighbouring link: split any overlap halfway between the two words
      for (const a of boxes) {
        for (const b of boxes) {
          if (a === b || a.tr > b.tl || Math.abs(a.t - b.t) >= a.hh) continue;
          if (a.r > b.l) {
            const mid = (a.tr + b.tl) / 2;
            a.r = Math.min(a.r, mid);
            b.l = Math.max(b.l, mid);
          }
        }
      }
      for (const { link, l, r, t, hh } of boxes) {
        Object.assign(link.style, {
          left: `${(l / width) * 100}%`,
          top: `${t}px`,
          width: `${((r - l) / width) * 100}%`,
          height: `${hh}px`,
        });
        wrap.appendChild(link);
      }

      frag.appendChild(wrap);
    }

    box.replaceChildren(frag);
  };

  const render = async () => {
    const width = box.clientWidth;
    if (!doc || Math.abs(width - lastWidth) < 40) return;
    lastWidth = width;
    await renderPages(width);
  };

  window.pdfjsLib
    .getDocument(fresh)
    .promise.then((loaded) => {
      doc = loaded;
      return render();
    })
    .catch(fail);

  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 250);
  });
});

// Download button: fetches the PDF and shows the progress inside the button, then a done state
function initDownload() {
  const a = document.querySelector(".bar a.btn.solid[download]");
  if (!a || !window.fetch || !window.ReadableStream) return;
  const ar = document.documentElement.lang === "ar";
  const t = ar
    ? { go: "تنزيل PDF", ing: "جارٍ التنزيل", done: "تم التنزيل" }
    : { go: "Download PDF", ing: "Downloading", done: "Downloaded" };
  const ic = a.querySelector("svg");
  a.textContent = "";
  a.innerHTML = `<span class="b-fill" aria-hidden="true"></span><span class="b-ic" aria-hidden="true"><svg class="ic i-dl" viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg><svg class="ic i-ok" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="b-tx">${t.go}</span><span class="b-short" aria-hidden="true">PDF</span><span class="b-pc" aria-hidden="true"></span><span class="vh" aria-live="polite"></span>`;
  ic?.remove();
  a.setAttribute("aria-label", t.go);
  const tx = a.querySelector(".b-tx");
  const pc = a.querySelector(".b-pc");
  const live = a.querySelector("[aria-live]");
  let busy = false;
  const set = (p) => {
    a.style.setProperty("--p", p.toFixed(3));
    pc.textContent = `${Math.round(p * 100)}%`;
  };
  a.addEventListener("click", async (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    a.classList.remove("ok");
    a.classList.add("ing");
    a.setAttribute("aria-busy", "true");
    tx.textContent = t.ing;
    live.textContent = t.ing;
    set(0);
    let real = 0;
    let shown = 0;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      // Ease the shown value toward the real one, and take at least 0.9 s so the motion reads
      const cap = Math.min(1, (performance.now() - t0) / 900);
      shown += (Math.min(real, cap) - shown) * 0.18;
      set(shown);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    try {
      const res = await fetch(a.href);
      if (!res.ok) throw new Error(res.status);
      const total = +res.headers.get("content-length") || 0;
      const reader = res.body.getReader();
      const parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        real = total ? got / total : Math.min(0.9, real + 0.05);
      }
      real = 1;
      await new Promise((r) => {
        const wait = () => (shown > 0.995 ? r() : requestAnimationFrame(wait));
        wait();
      });
      cancelAnimationFrame(raf);
      set(1);
      const url = URL.createObjectURL(new Blob(parts, { type: "application/pdf" }));
      const tmp = document.createElement("a");
      tmp.href = url;
      tmp.download = a.getAttribute("download");
      document.body.append(tmp);
      tmp.click();
      tmp.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      a.classList.replace("ing", "ok");
      tx.textContent = t.done;
      live.textContent = t.done;
      setTimeout(() => {
        a.classList.remove("ok");
        tx.textContent = t.go;
        set(0);
        busy = false;
      }, 2600);
    } catch {
      cancelAnimationFrame(raf);
      a.classList.remove("ing");
      tx.textContent = t.go;
      busy = false;
      location.href = a.href;
    }
    a.removeAttribute("aria-busy");
  });
}
