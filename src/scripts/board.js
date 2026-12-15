// Neural net on the signal board: lights one path through the layers when visible or tapped.
export function initBoard() {
  const board = document.querySelector(".board");
  if (!board) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const layers = [3, 5, 5, 2];
  const points = layers.map((count, i) =>
    Array.from({ length: count }, (_, j) => [340 + i * 60, 70 + (160 / (count + 1)) * (j + 1)]),
  );

  const edgeGroup = board.querySelector("#nn .edges");
  const nodeGroup = board.querySelector("#nn .nodes");
  const nodes = [];
  const edges = [];

  const createSvg = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    return el;
  };

  points.forEach((col, i) => {
    nodes[i] = [];
    edges[i] = [];
    if (!i) return;
    points[i - 1].forEach((a, ai) => {
      col.forEach((b, bi) => {
        const line = createSvg("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "edge" });
        line.style.setProperty("--d", `${i * 0.3}s`);
        line.dataset.a = String(ai);
        line.dataset.b = String(bi);
        edgeGroup.appendChild(line);
        edges[i].push(line);
      });
    });
  });

  points.forEach((col, i) => {
    col.forEach((pt) => {
      const circle = createSvg("circle", { cx: pt[0], cy: pt[1], r: 7, class: "node" });
      circle.style.setProperty("--d", `${i * 0.3}s`);
      nodeGroup.appendChild(circle);
      nodes[i].push(circle);
    });
  });

  let busy = false;
  const pass = () => {
    if (busy) return;
    busy = true;
    const pick = layers.map((count) => Math.floor(Math.random() * count));
    for (const el of board.querySelectorAll("#nn .on, #nn .hot")) {
      el.classList.remove("on", "hot");
    }

    layers.forEach((_, i) => {
      setTimeout(() => {
        nodes[i][pick[i]].classList.add("on");
        if (i) {
          edges[i].forEach((line) => {
            if (+line.dataset.a === pick[i - 1] && +line.dataset.b === pick[i]) {
              line.classList.add("hot");
            }
          });
        }
        if (i === layers.length - 1) {
          setTimeout(() => {
            busy = false;
          }, 500);
        }
      }, 260 * i);
    });
  };

  board.addEventListener("pointerdown", pass);
  if (!("IntersectionObserver" in window)) {
    pass();
    return;
  }
  let timer;
  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (entry.isIntersecting) {
      pass();
      timer = setInterval(pass, 1800);
    }
  }).observe(board);
}
